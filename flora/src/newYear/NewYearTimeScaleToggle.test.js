import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import NewYearTimeScaleToggle from "./NewYearTimeScaleToggle";
import { configureNewYearClock, getNewYearTimeScaleId } from "./newYearClock";

describe("New Year time scale toggle", () => {
  test("switches the map day duration from the top-left control", () => {
    configureNewYearClock({ testEve: true, now: Date.parse("2026-12-22T14:38:00.000Z") });
    render(<NewYearTimeScaleToggle />);

    expect(screen.getByRole("group", { name: "Ускорение времени" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Обычно" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "20 мин" }));
    expect(getNewYearTimeScaleId()).toBe("20");
    expect(screen.getByRole("button", { name: "20 мин" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "2 мин" }));
    expect(getNewYearTimeScaleId()).toBe("2");
  });
});
