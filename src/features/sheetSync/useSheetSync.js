import { useCallback, useEffect, useRef, useState } from 'react';
import { isSheetBackend } from '../../config/dataBackend';
import {
  getCloudMeta,
  isWeekNavigationFresh,
  normalizeStore,
  pruneToSingleActiveDept,
  saveStore,
  setCloudMeta,
  setCloudPushHandler,
  ensureBootstrapAdminStaff,
} from '../../store/dbStore';
import { getSpreadsheetId } from './sheetStorage';
import {
  bootstrapScheduleStore,
  canSyncScheduleStore,
  fetchSheetProfile,
  pullScheduleStore,
  pushScheduleStoreIfNotStale,
} from '../scheduleSync/scheduleStoreClient';
import { sheetSyncBlockers } from '../../config/sheetSyncEnv';
import { mergeDeptEntriesOnPull, mergeMonthLayoutOnPull, mergeWeekViewCursor } from '../../logic/weekCursorMerge.js';
import { mergeStaffOnPull } from '../../logic/staffPullMerge.js';
import { mergeTasksOnPull } from '../../logic/tasksPullMerge.js';
import { mergeStoreStaffLoginEmails } from '../../logic/sheetStore/staffIdentityMerge.js';
import { hasPendingSheetEdits, isEditQuietPeriod } from '../../logic/pendingSheetEdits.js';
import { hasSheetPreviewSession } from '../account/previewSession';
import { getGoogleIdToken, subscribeGoogleIdToken } from './googleIdToken';
import {
  isBridgeAbortError,
  isCloudMetaFresh,
  isRetryableBridgeNetworkError,
  localStoreHasUsableSheetCache,
} from './bridgeRetry';

const PULL_INTERVAL_MS = 45_000;
const SOFT_RETRY_MS = [12_000, 30_000];
const QUIET_BG_PULL_MS = 12_000;

/**
 * F-304 — bootstrap Sheet, pull/push, conflict hint.
 */
export function useSheetSync({
  syncAuthReady,
  accountLoading,
  accountEmail,
  accountFullName,
  sheetConnectionRevision,
  setStore,
  storeRef,
  ensureSheets,
}) {
  const [sheetSyncError, setSheetSyncError] = useState('');
  const [sheetSyncNotice, setSheetSyncNotice] = useState('');
  const [sheetSyncAt, setSheetSyncAt] = useState(() => getCloudMeta().updatedAt || '');
  const [bootstrapOpen, setBootstrapOpen] = useState(false);
  const [bootstrapBusy, setBootstrapBusy] = useState(false);
  const forcePullRef = useRef(false);
  const bootstrapCheckedRef = useRef(false);
  /** Chặn push lên Sheet trước khi pull lần đầu thành công (tránh xóa NhanSu). */
  const sheetHydratedRef = useRef(false);
  const pushInFlightRef = useRef(false);
  const pushAgainRef = useRef(false);
  /** Hủy fetch bridge khi logout / đổi phiên — tránh chồng request Apps Script. */
  const sessionAbortRef = useRef(null);
  const pullInFlightRef = useRef(null);
  const softRetryTimersRef = useRef([]);
  const applyRemotePayloadRef = useRef(null);
  const pullFromSheetRef = useRef(null);

  const clearSoftRetries = useCallback(() => {
    softRetryTimersRef.current.forEach((id) => window.clearTimeout(id));
    softRetryTimersRef.current = [];
  }, []);

  /**
   * @param {{ allowSoft?: boolean, announce?: boolean }} [opts]
   * Có cache: F5/push nền fail mạng → im lặng + retry (tránh spam).
   * Chưa có cache (máy mới / ?sheet=): LUÔN hiện lỗi — không được giả «Chưa có nhân sự».
   */
  const reportBridgeFailure = useCallback((error, { allowSoft = true, announce = false } = {}) => {
    if (isBridgeAbortError(error)) return;
    const msg = error?.message || 'Lỗi đồng bộ Sheet.';
    const hasCache = localStoreHasUsableSheetCache(storeRef.current);
    const transient = isRetryableBridgeNetworkError(error) || error?.code === 'BRIDGE_NETWORK';
    // Soft chỉ khi ĐÃ có NhanSu/Task local — máy mới không cache thì phải báo đỏ.
    if (allowSoft && transient && hasCache) {
      sheetHydratedRef.current = true;
      setSheetSyncError('');
      if (announce) {
        setSheetSyncNotice(
          'Chưa đồng bộ được Sheet (bridge tạm bận). Đang dùng bản trên máy — thử «Đồng bộ từ Sheet» lại sau vài giây.'
        );
      }
      clearSoftRetries();
      SOFT_RETRY_MS.forEach((ms) => {
        const id = window.setTimeout(() => {
          if (!sessionAbortRef.current || sessionAbortRef.current.signal.aborted) return;
          void pullFromSheetRef.current?.(true, { announce: false });
        }, ms);
        softRetryTimersRef.current.push(id);
      });
      return;
    }
    if (announce || !hasCache) setSheetSyncError(msg);
    else if (transient) {
      clearSoftRetries();
      SOFT_RETRY_MS.forEach((ms) => {
        const id = window.setTimeout(() => {
          if (!sessionAbortRef.current || sessionAbortRef.current.signal.aborted) return;
          void pullFromSheetRef.current?.(true, { announce: false });
        }, ms);
        softRetryTimersRef.current.push(id);
      });
    }
  }, [clearSoftRetries, storeRef]);

  const patchCloudUpdatedAt = useCallback((updatedAt) => {
    if (!updatedAt) return;
    const prev = getCloudMeta();
    const prevTs = prev.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
    const nextTs = new Date(updatedAt).getTime() || 0;
    // Đang có sửa local (markStaffEdit…) — không lùi updatedAt theo Sheet cũ.
    if (nextTs < prevTs && hasPendingSheetEdits()) {
      return;
    }
    setCloudMeta({ ...prev, updatedAt });
  }, []);

  const markForcePull = useCallback(() => {
    forcePullRef.current = true;
    bootstrapCheckedRef.current = false;
    sheetHydratedRef.current = false;
  }, []);

  const applyRemotePayload = useCallback((remote, force) => {
    if (!remote?.payload?.departments) return false;
    const localMeta = getCloudMeta();
    const remoteTs = new Date(remote.updatedAt).getTime() || 0;
    const localTs = localMeta.updatedAt ? new Date(localMeta.updatedAt).getTime() : 0;
    // LWW bỏ qua payload đầy đủ — vẫn gộp loginEmail từ Sheet (sửa tay không đụng _meta).
    if (!force && localTs && remoteTs < localTs) {
      setStore((prev) => {
        const identity = mergeStoreStaffLoginEmails(prev, remote.payload);
        if (!identity.changed) return prev;
        const next = ensureSheets(identity.store);
        saveStore(next, { skipCloud: true });
        const dept = next.departments?.[0];
        if ((dept?.staff?.length || 0) > 0) sheetHydratedRef.current = true;
        return next;
      });
      return false;
    }
    let applied = false;
    setStore((prev) => {
      let next = ensureSheets(pruneToSingleActiveDept(normalizeStore(remote.payload)));
      // Luôn giữ cursor tuần/tháng đang xem khi đã có local — kể cả force pull
      // (trừ lần hydrate đầu chưa có store). F5 reset qua viewSessionCursors.
      if (prev?.sheetsByDept) {
        next = ensureSheets(mergeWeekViewCursor(prev, next));
      }
      // NhanSu / roomTable / Task / nghỉ / cath vừa sửa — không để pull Sheet (cũ) đè trước khi push kịp.
      // Kể cả force: vẫn giữ bản local khi mark còn TTL (tránh «Đồng bộ» xóa hàng vừa thêm).
      next = ensureSheets(mergeStaffOnPull(prev, next));
      next = ensureSheets(mergeTasksOnPull(prev, next));
      next = ensureSheets(mergeDeptEntriesOnPull(prev, next));
      next = ensureSheets(mergeMonthLayoutOnPull(prev, next));
      saveStore(next, { skipCloud: true });
      applied = true;
      return next;
    });
    if (!applied) return false;
    patchCloudUpdatedAt(remote.updatedAt);
    setSheetSyncAt(remote.updatedAt);
    setSheetSyncError('');
    setSheetSyncNotice('');
    clearSoftRetries();
    const dept = remote.payload.departments?.[0];
    if ((dept?.staff?.length || 0) > 0) sheetHydratedRef.current = true;
    return true;
  }, [clearSoftRetries, ensureSheets, patchCloudUpdatedAt, setStore]);

  const refreshSyncBlockerNotice = useCallback(() => {
    if (!isSheetBackend() || !getSpreadsheetId()) return;
    const blockers = sheetSyncBlockers({
      previewSession: hasSheetPreviewSession(),
      googleSignedIn: Boolean(getGoogleIdToken()),
    });
    if (blockers.length) {
      setSheetSyncNotice(blockers.join(' '));
    }
  }, []);

  const pullFromSheet = useCallback(async (force = false, { announce = false } = {}) => {
    if (!syncAuthReady || !getSpreadsheetId()) return;
    // Vừa sửa NhanSu / bệnh phòng — đợi push ghi Sheet trước (tránh đè + hủy debounce push).
    if (!force && !forcePullRef.current && isEditQuietPeriod()) return;
    if (!(await canSyncScheduleStore())) {
      refreshSyncBlockerNotice();
      return;
    }
    if (pullInFlightRef.current) {
      try {
        await pullInFlightRef.current;
      } catch {
        /* lỗi đã xử lý ở lần pull trước */
      }
      if (!force && !forcePullRef.current) return;
    }
    const signal = sessionAbortRef.current?.signal;
    const run = (async () => {
      try {
        const remote = await pullScheduleStore(storeRef.current, { signal });
        const did = applyRemotePayload(remote, force || forcePullRef.current);
        if (forcePullRef.current) forcePullRef.current = false;
        if (did) {
          setSheetSyncNotice('');
          setSheetSyncError('');
          clearSoftRetries();
        }
      } catch (error) {
        reportBridgeFailure(error, { announce });
      }
    })();
    pullInFlightRef.current = run;
    try {
      await run;
    } finally {
      if (pullInFlightRef.current === run) pullInFlightRef.current = null;
    }
  }, [
    applyRemotePayload,
    clearSoftRetries,
    refreshSyncBlockerNotice,
    reportBridgeFailure,
    storeRef,
    syncAuthReady,
  ]);

  applyRemotePayloadRef.current = applyRemotePayload;
  pullFromSheetRef.current = pullFromSheet;

  useEffect(() => {
    if (!isSheetBackend() || accountLoading || !getSpreadsheetId()) return;
    refreshSyncBlockerNotice();
  }, [accountLoading, refreshSyncBlockerNotice, sheetConnectionRevision, syncAuthReady]);

  const runBootstrap = useCallback(async () => {
    if (!syncAuthReady || !getSpreadsheetId()) return;
    setBootstrapBusy(true);
    setSheetSyncError('');
    try {
      let prepared = ensureBootstrapAdminStaff(storeRef.current, {
        email: accountEmail,
        fullName: accountFullName,
      });
      const res = await bootstrapScheduleStore(prepared);
      if (res?.updatedAt) {
        patchCloudUpdatedAt(res.updatedAt);
        setSheetSyncAt(res.updatedAt);
      }
      const normalized = ensureSheets(normalizeStore(prepared));
      setStore(normalized);
      saveStore(normalized, { skipCloud: true });
      setBootstrapOpen(false);
      bootstrapCheckedRef.current = true;
      sheetHydratedRef.current = true;
      await pullFromSheet(true);
    } catch (error) {
      setSheetSyncError(error?.message || 'Thiết lập Sheet thất bại.');
    } finally {
      setBootstrapBusy(false);
    }
  }, [
    accountEmail,
    accountFullName,
    patchCloudUpdatedAt,
    pullFromSheet,
    setStore,
    storeRef,
    syncAuthReady,
  ]);

  // Profile + bootstrap vs pull sau login / đổi sổ / F5
  useEffect(() => {
    if (!isSheetBackend() || accountLoading || !syncAuthReady || !getSpreadsheetId()) {
      sessionAbortRef.current?.abort();
      sessionAbortRef.current = null;
      clearSoftRetries();
      return undefined;
    }
    sessionAbortRef.current?.abort();
    const ac = new AbortController();
    sessionAbortRef.current = ac;
    let cancelled = false;
    setSheetSyncError('');
    (async () => {
      try {
        if (!(await canSyncScheduleStore())) {
          refreshSyncBlockerNotice();
          return;
        }
        const hasCache = localStoreHasUsableSheetCache(storeRef.current);
        const metaAt = getCloudMeta().updatedAt;
        const hasMeta = Boolean(metaAt);
        const cacheFresh = hasCache && isCloudMetaFresh(metaAt);
        // F5: có cache + sync gần đây → không gọi bridge ngay (tránh notice/spam Apps Script).
        if (cacheFresh && !forcePullRef.current) {
          bootstrapCheckedRef.current = true;
          sheetHydratedRef.current = true;
          setSheetSyncError('');
          setSheetSyncNotice('');
          const quietId = window.setTimeout(() => {
            if (cancelled || ac.signal.aborted) return;
            void pullFromSheetRef.current?.(false, { announce: false });
          }, QUIET_BG_PULL_MS);
          softRetryTimersRef.current.push(quietId);
          return;
        }

        // Khoa đã có dữ liệu: bỏ getProfile (bớt 1 round-trip).
        const skipProfile = hasCache && hasMeta && !forcePullRef.current;
        if (!skipProfile) {
          const profile = await fetchSheetProfile({ signal: ac.signal });
          if (cancelled || ac.signal.aborted) return;
          if (profile?.bootstrapEligible) {
            bootstrapCheckedRef.current = true;
            setBootstrapOpen(true);
            return;
          }
        }
        bootstrapCheckedRef.current = true;
        if (hasCache) sheetHydratedRef.current = true;

        if (forcePullRef.current || !hasMeta) {
          const remote = await pullScheduleStore(storeRef.current, { signal: ac.signal });
          if (cancelled || ac.signal.aborted) return;
          if (!remote?.payload?.departments) {
            if (!hasCache) {
              setSheetSyncNotice('Không đọc được dữ liệu từ Sheet — không ghi đè. Kiểm tra tab NhanSu/Task.');
            }
            return;
          }
          applyRemotePayloadRef.current?.(remote, forcePullRef.current || !hasMeta);
          if (forcePullRef.current) forcePullRef.current = false;
          setSheetSyncError('');
          setSheetSyncNotice('');
        } else {
          await pullFromSheetRef.current?.(false, { announce: false });
        }
      } catch (error) {
        if (cancelled || isBridgeAbortError(error)) return;
        reportBridgeFailure(error, { announce: false });
        if (forcePullRef.current) forcePullRef.current = false;
      }
    })();
    return () => {
      cancelled = true;
      ac.abort();
      clearSoftRetries();
      if (sessionAbortRef.current === ac) sessionAbortRef.current = null;
    };
    // Cố ý không phụ thuộc applyRemotePayload/pullFromSheet — tránh abort giữa chừng khi F5.
  }, [
    accountLoading,
    syncAuthReady,
    accountEmail,
    sheetConnectionRevision,
    clearSoftRetries,
    refreshSyncBlockerNotice,
    reportBridgeFailure,
    storeRef,
  ]);

  // Push debounced từ saveStore — kiểm tra remote mới hơn trước khi ghi
  useEffect(() => {
    if (!isSheetBackend()) return undefined;

    const runPush = async (_snapshot) => {
      // Luôn lấy store mới nhất — tránh debounce push bản cũ sau khi pull xen giữa.
      const nextStore = storeRef.current;
      if (!nextStore) return;
      if (!syncAuthReady) return;
      if (!sheetHydratedRef.current) return;
      if (!(await canSyncScheduleStore())) return;
      if (bootstrapOpen) return;
      if (pushInFlightRef.current) {
        pushAgainRef.current = true;
        return;
      }
      pushInFlightRef.current = true;
      pushAgainRef.current = false;
      try {
        const result = await pushScheduleStoreIfNotStale(nextStore);
        if (result?.outcome === 'skipped_remote_newer') {
          if (hasPendingSheetEdits()) {
            setSheetSyncNotice('Sheet có bản mới hơn nhưng đang giữ sửa local — thử Đồng bộ sau vài giây.');
            return;
          }
          setSheetSyncNotice('Sheet Google mới hơn — đã bỏ qua ghi đè. Bấm «Đồng bộ từ Sheet».');
          if (!isWeekNavigationFresh()) await pullFromSheet(true);
          return;
        }
        if (result?.outcome === 'pushed' && result.updatedAt) {
          // Chỉ gộp loginEmail vào store hiện tại — không restore snapshot lúc bắt đầu push
          // (tránh hoàn tác «Tuần sau» khi push còn đang chạy).
          if (result.identityFromRemote) {
            setStore((prev) => {
              const merged = mergeStoreStaffLoginEmails(prev, result.identityFromRemote);
              if (!merged.changed) return prev;
              const next = ensureSheets(merged.store);
              saveStore(next, { skipCloud: true });
              return next;
            });
          }
          // Không clear roomTable/staff/dept/month marks sau push — pull kế tiếp
          // còn cần giữ bản local đến khi Sheet kịp có cùng dữ liệu (TTL).
          patchCloudUpdatedAt(result.updatedAt);
          setSheetSyncAt(result.updatedAt);
          setSheetSyncNotice('');
          setSheetSyncError('');
        }
      } catch (error) {
        // Push nền sau F5 hay fail mạng — không được gắn banner đỏ (lỗi user báo đi báo lại).
        reportBridgeFailure(error, { announce: false });
      } finally {
        pushInFlightRef.current = false;
        if (pushAgainRef.current) {
          pushAgainRef.current = false;
          if (storeRef.current) void runPush(storeRef.current);
        }
      }
    };

    setCloudPushHandler(runPush);
    return () => setCloudPushHandler(null);
  }, [
    bootstrapOpen,
    ensureSheets,
    patchCloudUpdatedAt,
    pullFromSheet,
    reportBridgeFailure,
    setStore,
    storeRef,
    syncAuthReady,
  ]);

  // Pull định kỳ + khi quay lại tab
  useEffect(() => {
    if (!isSheetBackend() || !syncAuthReady || bootstrapOpen) return undefined;

    const onVisible = () => {
      if (document.visibilityState === 'visible') pullFromSheet(false);
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') pullFromSheet(false);
    }, PULL_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [bootstrapOpen, pullFromSheet, syncAuthReady]);

  // Token Google cấp lại (hết hạn ~1h / F5 mất sessionStorage) → kéo Sheet ngay.
  useEffect(() => {
    if (!isSheetBackend() || !syncAuthReady || bootstrapOpen) return undefined;
    return subscribeGoogleIdToken((token) => {
      if (!token) {
        refreshSyncBlockerNotice();
        return;
      }
      forcePullRef.current = true;
      setSheetSyncError('');
      setSheetSyncNotice('Đã có token Google — đang đồng bộ Sheet…');
      void pullFromSheetRef.current?.(true, { announce: true });
    });
  }, [bootstrapOpen, refreshSyncBlockerNotice, syncAuthReady]);

  const manualPull = useCallback(() => {
    forcePullRef.current = true;
    return pullFromSheet(true, { announce: true });
  }, [pullFromSheet]);

  return {
    sheetSyncError,
    sheetSyncNotice,
    sheetSyncAt,
    bootstrapOpen,
    setBootstrapOpen,
    bootstrapBusy,
    runBootstrap,
    manualPull,
    markForcePull,
  };
}
