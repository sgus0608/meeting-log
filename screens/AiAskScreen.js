// screens/AiAskScreen.js
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

const BASE_URL = "http://13.209.38.1:8080/api";

/**
 * Props:
 * - meetingId: string|number
 * - meeting: object (optional) // 상세에서 넘겨준 회의 데이터
 * - onBack: () => void
 */
export default function AiAskScreen({ meetingId, meeting, onBack }) {
  const [input, setInput] = useState("");

  // message shape:
  // { id, role: "user"|"assistant", text, createdAt, meta?: { sourceContext?: string } }
  const [messages, setMessages] = useState(() => [
    {
      id: `sys-${Date.now()}`,
      role: "assistant",
      text:
        "회의 내용을 기반으로 질문해줘.\n예) 핵심 결정사항 3개 정리해줘 / 다음 액션아이템 추천해줘 / 회의에서 논쟁이 된 지점 알려줘",
      createdAt: Date.now(),
    },
  ]);

  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  const contextTitle = useMemo(() => {
    return meeting?.meetingName || meeting?.title || `회의 ID ${meetingId}`;
  }, [meeting, meetingId]);

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd?.({ animated: true });
    });
  };

  useEffect(() => {
    scrollToBottom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length]);

  const addMessage = (role, text, meta) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `${role}-${Date.now()}-${Math.random()}`,
        role,
        text,
        createdAt: Date.now(),
        meta: meta || undefined,
      },
    ]);
  };

  /**
   * ✅ 서버 호출 (네 스펙)
   * GET /v1/meeting/{meetingId}/qa?question=...
   * response:
   *  resultData.answer
   *  resultData.source_context
   *
   * ✅ 성공코드: 서버가 2000(또는 0 등)로 "성공"을 내려줄 수 있음
   */
  const askServer = async (question) => {
    const mid = meetingId != null ? String(meetingId) : "";
    if (!mid) throw new Error("meetingId가 비어있어.");

    const params = new URLSearchParams();
    params.append("question", question);

    const url = `${BASE_URL}/v1/meeting/${encodeURIComponent(mid)}/qa?${params.toString()}`;

    const res = await fetch(url, { method: "GET" });
    const raw = await res.text().catch(() => "");

    console.log("📡 QA url:", url);
    console.log("📡 QA status:", res.status);
    console.log("📡 QA raw:", raw);

    if (!res.ok) throw new Error(`HTTP ${res.status}\n${raw}`);

    let json = null;
    try {
      json = raw ? JSON.parse(raw) : null;
    } catch (e) {
      throw new Error(`JSON 파싱 실패\n${raw}`);
    }

    // ✅ 비즈니스 코드 체크: 서버가 "성공"을 code=2000으로 내려주는 케이스 허용
    const bizCode = json?.resultStatus?.code;

    // 필요한 성공코드가 더 있으면 여기에 추가
    const SUCCESS_CODES = new Set([0, 2000]);

    if (bizCode != null && !SUCCESS_CODES.has(bizCode)) {
      const msg = json?.resultStatus?.message || "AI 질문 실패";
      throw new Error(`${msg} (code: ${bizCode})`);
    }

    const answer = json?.resultData?.answer;
    const sourceContext = json?.resultData?.source_context;

    // ✅ answer가 없을 때는 최소한의 fallback 처리
    if (answer == null || answer === "") {
      // source_context라도 있으면 보여주도록 메시지 제공
      const fallback = "응답은 왔는데 답변 내용이 비어있어. (answer 없음)";
      return { answer: fallback, sourceContext };
    }

    return { answer, sourceContext };
  };

  const handleSend = async () => {
    const q = input.trim();
    if (!q || loading) return;

    setInput("");
    addMessage("user", q);

    try {
      setLoading(true);

      // ✅ 실제 서버 호출
      const { answer, sourceContext } = await askServer(q);

      // ✅ 성공 응답이면 answer + source_context 모두 화면에 표시
      addMessage("assistant", answer, { sourceContext });
    } catch (e) {
      console.log("❌ AI 질문 실패:", e);
      Alert.alert("오류", e?.message || "AI 응답을 가져오지 못했습니다.");
      addMessage("assistant", "응답을 가져오지 못했어. 잠시 후 다시 시도해줘.");
    } finally {
      setLoading(false);
    }
  };

  const renderMessage = (m) => {
    const isUser = m.role === "user";

    return (
      <View
        key={m.id}
        style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowAssistant]}
      >
        <View style={{ maxWidth: "85%" }}>
          <View style={[styles.msgBubble, isUser ? styles.msgBubbleUser : styles.msgBubbleAssistant]}>
            <Text style={[styles.msgText, isUser ? styles.msgTextUser : styles.msgTextAssistant]}>
              {m.text}
            </Text>
          </View>

          {/* ✅ 근거(source_context) 표시 */}
          {!isUser && !!m?.meta?.sourceContext && (
            <View style={styles.sourceCard}>
              <View style={styles.sourceHeader}>
                <Ionicons name="bookmark-outline" size={14} color="#5677FC" />
                <Text style={styles.sourceHeaderText}>근거</Text>
              </View>
              <Text style={styles.sourceText}>{m.meta.sourceContext}</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} activeOpacity={0.8} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color="#111" />
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
          AI 질문하기
        </Text>

        <View style={{ width: 36 }} />
      </View>

      {/* Body */}
      <View style={styles.body}>
        {/* Context hint */}
        <View style={styles.contextHint}>
          <Ionicons name="information-circle-outline" size={16} color="#6930FB" />
          <Text style={styles.contextHintText}>회의 컨텍스트: {contextTitle}</Text>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.chatScroll}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map(renderMessage)}

          {loading && (
            <View style={styles.loadingInline}>
              <ActivityIndicator size="small" color="#6930FB" />
              <Text style={styles.loadingInlineText}>답변 생성 중...</Text>
            </View>
          )}

          <View style={{ height: 8 }} />
        </ScrollView>
      </View>

      {/* Input */}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.inputBar}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="회의 내용 기반으로 질문해줘"
            placeholderTextColor="#B0B0B0"
            style={styles.input}
            multiline
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="send"
            onSubmitEditing={handleSend}
            blurOnSubmit={false} // multiline에서 엔터가 submit 되는 케이스 줄이기
          />

          <TouchableOpacity activeOpacity={0.9} onPress={handleSend} disabled={loading || !input.trim()}>
            <LinearGradient
              colors={loading || !input.trim() ? ["#CFC6FF", "#CFC6FF"] : ["#6930FB", "#A565F9"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.sendBtn}
            >
              <Ionicons name="send" size={16} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F6F6" },

  header: {
    height: 56,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) : 0,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "700", color: "#000000" },

  body: { flex: 1, paddingHorizontal: 16, paddingTop: 10 },

  contextHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECECEC",
  },
  contextHintText: { flex: 1, fontSize: 12, color: "#444" },

  chatScroll: { flex: 1, marginTop: 12 },
  chatContent: { paddingBottom: 12 },

  msgRow: { marginBottom: 10, flexDirection: "row" },
  msgRowUser: { justifyContent: "flex-end" },
  msgRowAssistant: { justifyContent: "flex-start" },

  msgBubble: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 },
  msgBubbleUser: { backgroundColor: "#6930FB" },
  msgBubbleAssistant: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#ECECEC" },

  msgText: { fontSize: 13, lineHeight: 18 },
  msgTextUser: { color: "#FFFFFF", fontWeight: "600" },
  msgTextAssistant: { color: "#111" },

  sourceCard: {
    marginTop: 8,
    backgroundColor: "#F6F6F6",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#ECECEC",
  },
  sourceHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  sourceHeaderText: { fontSize: 11, fontWeight: "700", color: "#5677FC" },
  sourceText: { fontSize: 12, color: "#333", lineHeight: 18 },

  loadingInline: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 },
  loadingInlineText: { fontSize: 12, color: "#5D5D5D" },

  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#EAEAEA",
    backgroundColor: "#F6F6F6",
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECECEC",
    fontSize: 14,
    color: "#111",
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
