import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import NewYearPerfToggle from "./NewYearPerfToggle";

describe("New Year performance toggle", () => {
  test("opens the confirmation plaque and enables the simple mode", () => {
    const onChange = jest.fn();
    render(<NewYearPerfToggle lowPerformanceMode={false} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Попроще" }));

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(
      screen.getByText(/В этом варианте всё станет намного проще/)
    ).toBeTruthy();
    expect(screen.getByText(/Отключится большинство анимаций/)).toBeTruthy();
    expect(screen.getByText(/за счет чего всё станет работать быстрее/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Да, отключить" }));

    expect(onChange).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Попроще" })).toBeNull();
  });

  test("keeps the full mode when the plaque is dismissed", () => {
    const onChange = jest.fn();
    render(<NewYearPerfToggle lowPerformanceMode={false} onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Попроще" }));
    fireEvent.click(screen.getByRole("button", { name: "Нет, оставить" }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
