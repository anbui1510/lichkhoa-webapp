import React, { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { filterAuditEvents } from '../logic/auditLog';
import { listMonthSnapshots } from '../logic/monthSnapshots';

/**
 * F-219 — nhật ký + snapshot khôi phục tháng (Mod/Admin).
 */
export function MonthAuditPanel({
  open,
  onOpenChange,
  monthKey,
  auditEvents = [],
  monthSnapshots = [],
  onRestore,
  busy = false,
}) {
  const [byFilter, setByFilter] = useState('');
  const [confirmId, setConfirmId] = useState(null);

  const events = useMemo(
    () => filterAuditEvents(auditEvents, { monthKey, by: byFilter }),
    [auditEvents, monthKey, byFilter]
  );
  const snaps = useMemo(
    () => listMonthSnapshots(monthSnapshots, monthKey),
    [monthSnapshots, monthKey]
  );
  const pending = snaps.find((s) => s.id === confirmId);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Nhật ký & phiên bản tháng</DialogTitle>
            <DialogDescription>
              Tháng {monthKey || '—'}. Khôi phục snapshot gần đây trong app; sự cố nặng dùng lịch sử phiên bản Google Sheet.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 overflow-y-auto pr-1">
            <div className="grid gap-2">
              <Label htmlFor="audit-by-filter">Lọc theo người sửa</Label>
              <Input
                id="audit-by-filter"
                value={byFilter}
                onChange={(e) => setByFilter(e.target.value)}
                placeholder="email hoặc tên…"
              />
            </div>

            <section>
              <h3 className="text-sm font-medium mb-2">Snapshot gần đây</h3>
              {snaps.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có snapshot (tạo khi Public / Khóa).</p>
              ) : (
                <ul className="space-y-2">
                  {snaps.slice(0, 20).map((s) => (
                    <li
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
                    >
                      <div>
                        <div>{new Date(s.at).toLocaleString('vi-VN')}</div>
                        <div className="text-muted-foreground">
                          {s.reason} · {s.by || '—'}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setConfirmId(s.id)}
                      >
                        Khôi phục
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3 className="text-sm font-medium mb-2">Nhật ký</h3>
              {events.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có sự kiện.</p>
              ) : (
                <ul className="space-y-1 max-h-56 overflow-y-auto text-sm">
                  {events.slice(0, 100).map((ev) => (
                    <li key={ev.id || `${ev.at}-${ev.action}-${ev.cellKey}`} className="border-b py-1.5">
                      <div className="font-medium">
                        {ev.action}
                        {ev.cellKey ? ` · ${ev.cellKey}` : ''}
                      </div>
                      <div className="text-muted-foreground">
                        {ev.at ? new Date(ev.at).toLocaleString('vi-VN') : '—'}
                        {' · '}
                        {ev.by || '—'}
                        {ev.before || ev.after
                          ? ` · “${String(ev.before).slice(0, 40)}” → “${String(ev.after).slice(0, 40)}”`
                          : ''}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(confirmId)} onOpenChange={(v) => !v && setConfirmId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Khôi phục snapshot?</DialogTitle>
            <DialogDescription>
              Ghi đè lưới tháng hiện tại bằng bản
              {pending ? ` ${new Date(pending.at).toLocaleString('vi-VN')} (${pending.reason})` : ''}.
              Hệ thống sẽ lưu snapshot trước khi khôi phục.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmId(null)}>
              Hủy
            </Button>
            <Button
              type="button"
              disabled={busy || !confirmId}
              onClick={() => {
                onRestore?.(confirmId);
                setConfirmId(null);
              }}
            >
              Khôi phục
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
