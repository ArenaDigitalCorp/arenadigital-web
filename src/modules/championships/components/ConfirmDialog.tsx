'use client'

import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { ConfirmCopy } from '../lifecycle'

export function ConfirmDialog({
  copy,
  busy,
  onConfirm,
  onClose,
}: {
  copy: ConfirmCopy | null
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Dialog open={copy !== null} onOpenChange={open => !open && !busy && onClose()}>
      <DialogContent className="gap-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:max-w-md sm:p-7 [&_[data-slot=dialog-close]]:text-[#0D3B45] [&_[data-slot=dialog-close]]:opacity-100">
        {copy && (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-[#0D3B45]">{copy.title}</DialogTitle>
              <DialogDescription className="mt-3 text-sm leading-relaxed text-slate-700">{copy.description}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-6 flex w-full flex-row gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                className="h-11 flex-1 rounded-lg border-[#0D3B45] text-[#0D3B45]"
                onClick={onClose}
              >
                Fechar
              </Button>
              <Button
                type="button"
                disabled={busy}
                className="h-11 flex-1 rounded-lg bg-arena-button text-white hover:bg-arena-button-hover"
                onClick={onConfirm}
              >
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {copy.confirmLabel}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
