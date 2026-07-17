import React from "react";
import { render, screen } from "@testing-library/react-native";
import { Badge } from "../components/UI";
import { ThemeProvider } from "../context/ThemeContext";

describe("Badge", () => {
  it("renders with label", () => {
    render(
      <ThemeProvider>
        <Badge label="Test Badge" />
      </ThemeProvider>,
    );
    expect(screen.getByText("Test Badge")).toBeTruthy();
  });
});
