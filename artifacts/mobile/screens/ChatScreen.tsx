import Feather from "@expo/vector-icons/Feather";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import * as api from "@/lib/api";
import { timeAgo } from "@/lib/utils";

interface ChatScreenProps {
  taskId: string;
  taskTitle: string;
}

interface MessageBubble {
  msg: api.ChatMessage;
  isMine: boolean;
}

function groupByDate(messages: api.ChatMessage[]) {
  const groups: { date: string; data: api.ChatMessage[] }[] = [];
  let current = "";
  for (const msg of messages) {
    const d = new Date(msg.timestamp).toLocaleDateString();
    if (d !== current) {
      current = d;
      groups.push({ date: d, data: [] });
    }
    groups[groups.length - 1].data.push(msg);
  }
  return groups;
}

export default function ChatScreen({ taskId, taskTitle }: ChatScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [messages, setMessages] = useState<api.ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchMessages = useCallback(async () => {
    try {
      const data = await api.getChatMessages(taskId);
      setMessages(data);
    } catch {
      // silently fail — will retry on next poll
    }
  }, [taskId]);

  // Initial load + polling every 5 seconds
  useEffect(() => {
    fetchMessages();
    pollRef.current = setInterval(fetchMessages, 5000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchMessages]);

  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || !user || sending) return;

    setSending(true);
    const optimistic: api.ChatMessage = {
      id: `optimistic-${Date.now()}`,
      taskId,
      senderId: user.id,
      senderName: user.name,
      senderRole: user.role,
      content: trimmed,
      timestamp: new Date().toISOString(),
      read: false,
    };

    setMessages((prev) => [...prev, optimistic]);
    setInput("");

    try {
      const result = await api.sendChatMessage(taskId, {
        senderId: user.id,
        senderName: user.name,
        senderRole: user.role,
        content: trimmed,
      });
      if (result) {
        setMessages((prev) =>
          prev.map((m) => (m.id === optimistic.id ? result : m)),
        );
      }
    } catch {
      // Keep optimistic message on screen
    } finally {
      setSending(false);
    }
  }, [input, user, sending, taskId]);

  const renderDateHeader = (date: string) => (
    <View style={styles.dateHeader}>
      <Text style={[styles.dateHeaderText, { color: colors.mutedForeground }]}>
        {date}
      </Text>
    </View>
  );

  const renderMessage = ({ item }: { item: MessageBubble }) => {
    const { msg, isMine } = item;
    return (
      <View
        style={[
          styles.bubbleRow,
          isMine ? styles.bubbleRowMine : styles.bubbleRowTheirs,
        ]}
      >
        {!isMine && (
          <View
            style={[
              styles.avatar,
              { backgroundColor: msg.senderRole === "volunteer" ? colors.primary : colors.accent },
            ]}
          >
            <Text style={styles.avatarText}>
              {msg.senderName.charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
        <View
          style={[
            styles.bubble,
            isMine
              ? [styles.bubbleMine, { backgroundColor: colors.primary }]
              : [styles.bubbleTheirs, { backgroundColor: colors.card, borderColor: colors.border }],
          ]}
        >
          {!isMine && (
            <Text
              style={[
                styles.senderName,
                { color: msg.senderRole === "volunteer" ? colors.primary : colors.accent },
              ]}
            >
              {msg.senderName}
            </Text>
          )}
          <Text
            style={[
              styles.bubbleText,
              { color: isMine ? colors.primaryForeground : colors.text },
            ]}
          >
            {msg.content}
          </Text>
          <Text
            style={[
              styles.bubbleTime,
              { color: isMine ? "rgba(255,255,255,0.7)" : colors.mutedForeground },
            ]}
          >
            {timeAgo(msg.timestamp)}
          </Text>
        </View>
      </View>
    );
  };

  const enrichedMessages: MessageBubble[] = messages.map((msg) => ({
    msg,
    isMine: msg.senderId === user?.id,
  }));

  const dateGroups = groupByDate(messages);

  // Build flat data with date headers + messages
  const flatData: Array<{ type: "date"; date: string } | { type: "msg"; item: MessageBubble }> = [];
  let msgIdx = 0;
  for (const group of dateGroups) {
    flatData.push({ type: "date", date: group.date });
    for (const msg of group.data) {
      flatData.push({
        type: "msg",
        item: { msg, isMine: msg.senderId === user?.id },
      });
      msgIdx++;
    }
  }

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: topPadding + 8,
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.headerContent}>
          <Feather name="message-circle" size={20} color={colors.primary} />
          <View style={styles.headerTextWrap}>
            <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
              {taskTitle}
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
              Task Chat
            </Text>
          </View>
        </View>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={topPadding + 60}
      >
        <FlatList
          ref={flatListRef}
          data={flatData}
          keyExtractor={(item, i) =>
            item.type === "date" ? `date-${item.date}` : item.item.msg.id || `msg-${i}`
          }
          renderItem={({ item }) => {
            if (item.type === "date") return renderDateHeader(item.date);
            return renderMessage({ item: item.item });
          }}
          contentContainerStyle={[
            styles.messagesList,
            { paddingBottom: 16 },
          ]}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: false })
          }
          onLayout={() =>
            flatListRef.current?.scrollToEnd({ animated: false })
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Feather name="message-square" size={48} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                No messages yet. Start the conversation!
              </Text>
            </View>
          }
        />

        {/* Input bar */}
        <View
          style={[
            styles.inputBar,
            {
              paddingBottom: insets.bottom + 8,
              backgroundColor: colors.card,
              borderTopColor: colors.border,
            },
          ]}
        >
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.muted,
                color: colors.text,
                borderColor: colors.border,
              },
            ]}
            placeholder="Type a message..."
            placeholderTextColor={colors.mutedForeground}
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={1000}
          />
          <Pressable
            onPress={handleSend}
            disabled={!input.trim() || sending}
            style={[
              styles.sendButton,
              {
                backgroundColor:
                  input.trim() && !sending ? colors.primary : colors.muted,
              },
            ]}
          >
            <Feather
              name="send"
              size={18}
              color={
                input.trim() && !sending
                  ? colors.primaryForeground
                  : colors.mutedForeground
              }
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  dateHeader: {
    alignItems: "center",
    marginVertical: 12,
  },
  dateHeaderText: {
    fontSize: 12,
    fontWeight: "500",
    paddingHorizontal: 12,
    paddingVertical: 4,
    overflow: "hidden",
  },
  bubbleRow: {
    flexDirection: "row",
    marginBottom: 8,
    alignItems: "flex-end",
  },
  bubbleRowMine: {
    justifyContent: "flex-end",
  },
  bubbleRowTheirs: {
    justifyContent: "flex-start",
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  bubble: {
    maxWidth: "75%",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleMine: {
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    borderWidth: 1,
    borderBottomLeftRadius: 4,
  },
  senderName: {
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 2,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 20,
  },
  bubbleTime: {
    fontSize: 10,
    marginTop: 4,
    alignSelf: "flex-end",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 100,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
  },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
});
