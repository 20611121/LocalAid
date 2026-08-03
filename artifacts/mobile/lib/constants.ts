import { RequestCategory } from "./types";

export const CATEGORY_LABELS: Record<RequestCategory, string> = {
  elderly_care: "Elderly Care",
  emergency: "Emergency",
  blood_donation: "Blood Donation",
  welfare: "Welfare",
  food: "Food",
  medical: "Medical",
  shelter: "Shelter",
  education: "Education",
  other: "Other",
};

export const BADGES_CONFIG: Record<
  string,
  { label: string; labelKey: string; icon: string; color: string; desc: string }
> = {
  first_task: {
    label: "First Step",
    labelKey: "firstStep",
    icon: "star",
    color: "#F59E0B",
    desc: "Completed your first task",
  },
  ten_tasks: {
    label: "10 Tasks",
    labelKey: "tenTasks",
    icon: "award",
    color: "#F58A2A",
    desc: "Completed 10 tasks",
  },
  fifty_hours: {
    label: "50 Hours",
    labelKey: "fiftyHours",
    icon: "clock",
    color: "#0B6B4A",
    desc: "50 volunteer hours contributed",
  },
  hundred_hours: {
    label: "Century",
    labelKey: "hundredHours",
    icon: "zap",
    color: "#EF4444",
    desc: "100+ volunteer hours",
  },
};
