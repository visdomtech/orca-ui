import { MoreOutlined } from "@ant-design/icons";
import { Button, Dropdown, type MenuProps as AntMenuProps } from "antd";
import { useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from "react";

export interface MenuAction {
  id: string;
  label: ReactNode;
  icon?: ReactElement;
  danger?: boolean;
  disabled?: boolean;
  description?: ReactNode;
}

export type MenuItem = MenuAction | "divider";

export type MenuAlign = "start" | "end";

export interface MenuProps {
  items: MenuItem[];
  onSelect: (id: string) => void;
  align?: MenuAlign;
  /** Keeps the menu shut; an open menu closes when this turns on. */
  disabled?: boolean;
  trigger: (api: { open: boolean; toggle: (e: MouseEvent<HTMLElement>) => void }) => ReactElement;
}

function toAntItems(items: MenuItem[], onSelect: (id: string) => void): AntMenuProps["items"] {
  return items.map((item, i) => {
    if (item === "divider") return { type: "divider" as const, key: `d-${i}` };
    return {
      key: item.id,
      icon: item.icon,
      danger: item.danger,
      disabled: item.disabled,
      label: (
        <div>
          <div>{item.label}</div>
          {item.description && (
            <div style={{ fontSize: 12, color: "rgba(0,0,0,0.45)", lineHeight: 1.3 }}>
              {item.description}
            </div>
          )}
        </div>
      ),
      onClick: () => onSelect(item.id),
    };
  });
}

export function Menu({ items, onSelect, align = "end", disabled = false, trigger }: MenuProps) {
  const [open, setOpen] = useState(false);
  // Close when disabled turns on, so it doesn't pop back when it turns off.
  const [wasDisabled, setWasDisabled] = useState(disabled);
  if (disabled !== wasDisabled) {
    setWasDisabled(disabled);
    if (disabled) setOpen(false);
  }
  const shown = open && !disabled;
  // Menu-button pattern: focus moves into the menu when it opens (autoFocus
  // below) and goes back to whatever had it — the trigger — when it closes.
  const returnFocusTo = useRef<HTMLElement | null>(null);
  const change = (next: boolean) => {
    const value = next && !disabled;
    const active = document.activeElement;
    if (value) {
      returnFocusTo.current = active instanceof HTMLElement ? active : null;
    } else if (active?.closest('[role="menu"]')) {
      returnFocusTo.current?.focus({ preventScroll: true });
    }
    setOpen(value);
  };
  const toggle = () => setOpen((v) => !v && !disabled);
  return (
    <Dropdown
      open={shown}
      // Gated here rather than with Dropdown's `disabled`: toggling that off
      // again leaves the trigger unresponsive to clicks.
      onOpenChange={change}
      autoFocus
      trigger={["click"]}
      placement={align === "end" ? "bottomRight" : "bottomLeft"}
      menu={{ items: toAntItems(items, onSelect) }}
    >
      {trigger({ open: shown, toggle })}
    </Dropdown>
  );
}

export interface MeatballMenuProps extends Omit<MenuProps, "trigger"> {
  "aria-label"?: string;
}

export function MeatballMenu({ items, onSelect, align, disabled, ...aria }: MeatballMenuProps) {
  return (
    <Menu
      items={items}
      onSelect={onSelect}
      align={align}
      disabled={disabled}
      trigger={() => (
        <Button
          type="text"
          size="small"
          disabled={disabled}
          icon={<MoreOutlined />}
          aria-label={aria["aria-label"] ?? "More actions"}
        />
      )}
    />
  );
}
