import React from "react";
import { render, screen } from "@testing-library/react-native";
import VolunteerLeaderboard from "../screens/VolunteerLeaderboard";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider } from "../context/ThemeContext";

jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    user: {
      id: "vol-1",
      name: "Volunteer User",
      role: "volunteer",
      completedTaskCount: 5,
      totalHoursContributed: 20,
    },
  }),
}));

jest.mock("@/context/DataContext", () => ({
  useData: () => ({
    volunteers: [
      {
        id: "vol-1",
        name: "Volunteer User",
        completedTaskCount: 5,
        totalHoursContributed: 20,
        district: "Kathmandu",
      },
      {
        id: "vol-2",
        name: "Second Volunteer",
        completedTaskCount: 10,
        totalHoursContributed: 30,
        district: "Pokhara",
      },
    ],
  }),
}));

jest.mock("expo-linear-gradient", () => {
  const { View } = require("react-native");
  return {
    LinearGradient: ({ children, style }: any) => <View style={style}>{children}</View>,
  };
});

describe("VolunteerLeaderboard Screen", () => {
  it("renders volunteers list and my ranking", () => {
    const initialMetrics = {
      frame: { x: 0, y: 0, width: 0, height: 0 },
      insets: { top: 0, left: 0, right: 0, bottom: 0 },
    };

    render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <VolunteerLeaderboard />
        </ThemeProvider>
      </SafeAreaProvider>,
    );

    // Should find the volunteer names
    expect(screen.getByText("Volunteer User (You)")).toBeTruthy();
    expect(screen.getByText("Second Volunteer")).toBeTruthy();

    // Should render points correctly (Second Volunteer: 10*100 + 30*5 = 1150 pts, Volunteer User: 5*100 + 20*5 = 600)
    expect(screen.getByText("1,150")).toBeTruthy();
    expect(screen.getByText("600")).toBeTruthy();
  });
});
