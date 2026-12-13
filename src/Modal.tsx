import { Modal as AntModal } from "antd";
import { useEffect, type ReactNode, type RefObject } from "react";

import { MODAL_WIDTHS } from "./modalWidths";

export type ModalSize = keyof typeof MODAL_WIDTHS;

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  size?: ModalSize;
  footer?: ReactNode;
  initialFocusRef?: RefObject<HTMLElement | null>;
  dismissible?: boolean;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  size = "md",
  footer,
  initialFocusRef,
  dismissible = true,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open || !initialFocusRef) return;
    const id = window.setTimeout(() => initialFocusRef.current?.focus(), 50);
    return () => window.clearTimeout(id);
  }, [open, initialFocusRef]);

  return (
    <AntModal
      open={open}
      onCancel={dismissible ? onClose : undefined}
      title={title}
      width={MODAL_WIDTHS[size]}
      footer={footer ?? null}
      closable={dismissible}
      maskClosable={dismissible}
      keyboard={dismissible}
      destroyOnHidden
    >
      {children}
    </AntModal>
  );
}
