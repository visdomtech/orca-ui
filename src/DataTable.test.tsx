// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { DataTable, type DataTableColumn, type SortState } from "./DataTable";

interface Row {
  id: string;
  name: string;
}

const rows: Row[] = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, name: `Person ${i}` }));

const columns: DataTableColumn<Row>[] = [
  { id: "name", header: "Name", render: (r) => r.name, sortable: true, hideable: false },
  { id: "title", header: "Title", render: () => "t", sortable: true },
  { id: "location", header: "Location", render: () => "l", sortable: true },
  { id: "email", header: "Email", render: () => "e", defaultHidden: true },
];

beforeAll(() => {
  // antd's Select measures itself with ResizeObserver, which jsdom lacks.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  // antd's responsive helpers need matchMedia, which jsdom lacks too.
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

afterEach(cleanup);

const header = (id: string) => {
  const th = document.querySelector<HTMLElement>(`th[data-column-id="${id}"]`);
  if (!th) throw new Error(`no header for ${id}`);
  return th;
};
const shownHeaderIds = () =>
  Array.from(document.querySelectorAll<HTMLElement>("thead th[data-column-id]"))
    .map((th) => th.dataset.columnId)
    .filter((id) => !id?.startsWith("__"));

/** A table in edit mode that applies its own changes, as useColumnEditor would. */
function EditableTable({ initial, disabled, onChange }: { initial: string[]; disabled?: boolean; onChange?: (ids: string[]) => void }) {
  const [ids, setIds] = useState(initial);
  return (
    <DataTable<Row>
      data={rows.slice(0, 2)}
      columns={columns}
      rowKey={(r) => r.id}
      visibleColumnIds={ids}
      columnEditing={{
        disabled,
        onChange: (next) => {
          onChange?.(next);
          setIds(next);
        },
      }}
    />
  );
}

describe("DataTable headers", () => {
  it("truncates a header only when its column has a width", () => {
    render(
      <DataTable<Row>
        data={rows.slice(0, 1)}
        columns={[
          { id: "name", header: "Full name of the person", render: (r) => r.name },
          { id: "title", header: "Job title", render: () => "t", width: 80 },
        ]}
        rowKey={(r) => r.id}
      />,
    );
    const free = screen.getByText("Full name of the person");
    expect(free.style.whiteSpace).not.toBe("nowrap");
    const fixed = screen.getByText("Job title");
    expect(fixed.style.whiteSpace).toBe("nowrap");
    expect(fixed.getAttribute("title")).toBe("Job title");
  });
});

describe("DataTable sorting", () => {
  function renderPaged(sort: SortState | null, visibleColumnIds?: string[]) {
    const onSortChange = vi.fn();
    const onPageChange = vi.fn();
    render(
      <DataTable<Row>
        data={rows}
        columns={columns}
        rowKey={(r) => r.id}
        sort={sort}
        onSortChange={onSortChange}
        visibleColumnIds={visibleColumnIds}
        pagination={{ page: 0, pageSize: 5, total: rows.length, onPageChange }}
      />,
    );
    return { onSortChange, onPageChange };
  }

  it("does not touch the sort when the page changes", () => {
    const { onSortChange, onPageChange } = renderPaged({ id: "title", direction: "asc" });
    fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
    expect(onSortChange).not.toHaveBeenCalled();
  });

  it("keeps a sort on a hidden column when the page changes", () => {
    const { onSortChange, onPageChange } = renderPaged({ id: "location", direction: "desc" }, ["name", "title"]);
    fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
    expect(onSortChange).not.toHaveBeenCalled();
  });

  it("reports a header click as a sort", () => {
    const { onSortChange } = renderPaged(null);
    fireEvent.click(screen.getByText("Title"));
    expect(onSortChange).toHaveBeenCalledWith({ id: "title", direction: "asc" });
  });
});

describe("DataTable column edit mode", () => {
  it("moves a focused header with the arrow keys and keeps focus on it", async () => {
    const onChange = vi.fn();
    render(<EditableTable initial={["name", "title", "location"]} onChange={onChange} />);
    header("title").focus();
    fireEvent.keyDown(header("title"), { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith(["name", "location", "title"]);
    expect(shownHeaderIds()).toEqual(["name", "location", "title"]);
    await waitFor(() => expect(document.activeElement).toBe(header("title")));
  });

  it("does not remove a required column with Delete", () => {
    const onChange = vi.fn();
    render(<EditableTable initial={["name", "title"]} onChange={onChange} />);
    fireEvent.keyDown(header("name"), { key: "Delete" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("removes a column with Delete and focuses the header that took its place", async () => {
    render(<EditableTable initial={["name", "title", "location"]} />);
    header("title").focus();
    fireEvent.keyDown(header("title"), { key: "Delete" });
    expect(shownHeaderIds()).toEqual(["name", "location"]);
    await waitFor(() => expect(document.activeElement).toBe(header("location")));
  });

  it("focuses the previous header after removing the last one", async () => {
    render(<EditableTable initial={["name", "title", "location"]} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove column Location" }));
    expect(shownHeaderIds()).toEqual(["name", "title"]);
    await waitFor(() => expect(document.activeElement).toBe(header("title")));
  });

  it("locks the headers while disabled", () => {
    const onChange = vi.fn();
    render(<EditableTable initial={["name", "title", "location"]} disabled onChange={onChange} />);
    fireEvent.keyDown(header("title"), { key: "ArrowLeft" });
    fireEvent.keyDown(header("title"), { key: "Delete" });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Remove column Title" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Add column" })).toHaveProperty("disabled", true);
    expect(header("title").getAttribute("draggable")).toBe("false");

    fireEvent.dragStart(header("title"), { dataTransfer: { setData: () => undefined, effectAllowed: "" } });
    fireEvent.drop(header("location"), { clientX: 0 });
    expect(onChange).not.toHaveBeenCalled();
    expect(header("title").style.opacity).toBe("1");
  });

  it("closes the new column's field picker when the headers lock", async () => {
    const props = { data: rows.slice(0, 1), columns, rowKey: (r: Row) => r.id, visibleColumnIds: ["name", "title"] };
    const { rerender } = render(<DataTable<Row> {...props} columnEditing={{ onChange: () => undefined }} />);
    fireEvent.click(screen.getByRole("button", { name: "Add column" }));
    await screen.findByRole("combobox", { name: "Field for the new column" });
    rerender(<DataTable<Row> {...props} columnEditing={{ onChange: () => undefined, disabled: true }} />);
    expect(screen.queryByRole("combobox", { name: "Field for the new column" })).toBeNull();
  });

  it("adds a hidden column with + and focuses its header", async () => {
    const onChange = vi.fn();
    render(<EditableTable initial={["name", "title"]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Add column" }));
    const option = await waitFor(() => {
      const item = document.querySelector<HTMLElement>('.ant-select-item-option[title="Email"]');
      if (!item) throw new Error("option not rendered");
      return item;
    });
    fireEvent.click(option);
    expect(onChange).toHaveBeenCalledWith(["name", "title", "email"]);
    expect(shownHeaderIds()).toEqual(["name", "title", "email"]);
    await waitFor(() => expect(document.activeElement).toBe(header("email")));
  });

  it("discards a new column with Escape and returns focus to +", async () => {
    const onChange = vi.fn();
    render(<EditableTable initial={["name", "title"]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Add column" }));
    const combobox = await screen.findByRole("combobox", { name: "Field for the new column" });
    act(() => {
      fireEvent.keyDown(combobox, { key: "Escape" });
    });
    expect(screen.queryByRole("combobox", { name: "Field for the new column" })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add column" })));
  });

  it("discards a new column with its remove button and returns focus to +", async () => {
    const onChange = vi.fn();
    render(<EditableTable initial={["name", "title"]} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Add column" }));
    await screen.findByRole("combobox", { name: "Field for the new column" });
    fireEvent.click(screen.getByRole("button", { name: "Discard new column" }));
    expect(screen.queryByRole("combobox", { name: "Field for the new column" })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add column" })));
  });

  it("clears drag state when edit mode ends mid-drag", () => {
    const { rerender } = render(
      <DataTable<Row>
        data={rows.slice(0, 1)}
        columns={columns}
        rowKey={(r) => r.id}
        visibleColumnIds={["name", "title"]}
        columnEditing={{ onChange: () => undefined }}
      />,
    );
    fireEvent.dragStart(header("title"), { dataTransfer: { setData: () => undefined, effectAllowed: "" } });
    expect(header("title").style.opacity).toBe("0.5");
    const props = { data: rows.slice(0, 1), columns, rowKey: (r: Row) => r.id, visibleColumnIds: ["name", "title"] };
    rerender(<DataTable<Row> {...props} />);
    rerender(<DataTable<Row> {...props} columnEditing={{ onChange: () => undefined }} />);
    expect(header("title").style.opacity).toBe("1");
  });
});
