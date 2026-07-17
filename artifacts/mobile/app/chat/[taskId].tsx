import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import ChatScreen from "@/screens/ChatScreen";
import { useData } from "@/context/DataContext";

export default function ChatRoute() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  const { requests } = useData();
  const task = requests.find((r) => r.id === taskId);

  return (
    <ChatScreen
      taskId={taskId ?? ""}
      taskTitle={task?.title ?? "Task Chat"}
    />
  );
}
