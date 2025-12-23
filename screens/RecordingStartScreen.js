// screens/RecordingScreen.js
import React, { useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

const BASE_URL = "http://13.209.38.1:8080/api"; // 필요시 수정
const CREATE_MEETING_PATH = "/v1/meeting";

/**
 * ✅ 숫자만으로 unqId 생성
 * - timestamp(13) + random(5) = 최대 18자리
 * - 서버 Long 타입 안전
 */
function generateUnqId() {
  const ts = Date.now(); // 13자리
  const rand = Math.floor(Math.random() * 100000); // 0 ~ 99999
  return Number(`${ts}${rand}`);
}

export default function RecordingScreen({ onStartRecordingSession }) {
  const [title, setTitle] = useState("");
  const [participantName, setParticipantName] = useState("");
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(false);

  const canSubmit = useMemo(
    () => title.trim().length > 0 && !loading,
    [title, loading]
  );

  /**
   * ✅ 참석자 추가
   * - unqId는 매번 새로 숫자로 생성
   * - 화면에는 userName만 표시
   */
  const addParticipant = useCallback(() => {
    const userName = participantName.trim();
    if (!userName) {
      Alert.alert("참석자 추가", "참석자 이름을 입력해주세요.");
      return;
    }

    let unqId = generateUnqId();
    let guard = 0;

    // 혹시라도 충돌 시 재생성 (거의 없음)
    while (participants.some((p) => p.unqId === unqId) && guard < 5) {
      unqId = generateUnqId();
      guard += 1;
    }

    setParticipants((prev) => [...prev, { unqId, userName }]);
    setParticipantName("");
  }, [participantName, participants]);

  const removeParticipant = useCallback((idx) => {
    setParticipants((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  /**
   * ✅ 회의 생성
   */
  const createMeeting = useCallback(async () => {
    if (!title.trim()) {
      Alert.alert("회의 제목", "회의 제목을 입력해주세요.");
      return;
    }

    const payload = {
      meetingName: title.trim(),
      participants: participants.map((p) => ({
        unqId: p.unqId,          // ✅ 숫자
        userName: p.userName,   // 문자열
      })),
    };

    try {
      setLoading(true);

      const res = await fetch(`${BASE_URL}${CREATE_MEETING_PATH}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const rawText = await res.text().catch(() => "");
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}\n${rawText}`);
      }

      let data = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        throw new Error(`JSON 파싱 실패\n${rawText}`);
      }

      const bizCode = data?.resultStatus?.code;
      if (bizCode != null && bizCode !== 2000) {
        throw new Error(
          data?.resultStatus?.message || "회의 생성 실패"
        );
      }

      const meetingId = data?.resultData;
      if (meetingId == null) {
        throw new Error("meetingId를 받지 못했습니다.");
      }

      onStartRecordingSession?.(String(meetingId), payload);
    } catch (e) {
      console.log("createMeeting error:", e);
      Alert.alert("회의 생성 실패", e?.message || "다시 시도해주세요.");
    } finally {
      setLoading(false);
    }
  }, [title, participants, onStartRecordingSession]);

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <View style={styles.root}>
          <View style={styles.statusBarPlaceholder} />

          {/* 헤더 */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>녹음</Text>
            <View style={styles.headerRightIcon}>
              <Ionicons name="settings-outline" size={20} color="#111" />
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="always"
          >
            {/* 녹음 시작 버튼 */}
            <View style={styles.centerArea}>
              <LinearGradient
                colors={["#6930FB", "#A565F9"]}
                style={styles.bigCircle}
              >
                <TouchableOpacity
                  style={[
                    styles.bigCircleInner,
                    !canSubmit && styles.bigCircleDisabled,
                  ]}
                  onPress={createMeeting}
                  disabled={!canSubmit}
                >
                  {loading ? (
                    <ActivityIndicator size="large" color="#FFF" />
                  ) : (
                    <Ionicons name="mic" size={36} color="#FFF" />
                  )}
                </TouchableOpacity>
              </LinearGradient>

              <Text style={styles.centerText}>
                {loading ? "회의 생성 중..." : "새 회의 녹음 시작"}
              </Text>
            </View>

            {/* 폼 */}
            <View style={styles.formArea}>
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.titleInput}
                  placeholder="회의 제목을 입력하세요"
                  value={title}
                  onChangeText={setTitle}
                />
              </View>

              <View style={styles.participantBlock}>
                <Text style={styles.participantLabel}>참석자</Text>

                <View style={styles.participantRow}>
                  <View style={styles.participantInputBox}>
                    <TextInput
                      style={styles.participantInput}
                      placeholder="참석자 이름 입력"
                      value={participantName}
                      onChangeText={setParticipantName}
                      onSubmitEditing={addParticipant}
                    />
                  </View>

                  <TouchableOpacity
                    style={styles.participantAddBtn}
                    onPress={addParticipant}
                  >
                    <Ionicons name="add" size={22} color="#FFF" />
                  </TouchableOpacity>
                </View>

                {participants.length > 0 && (
                  <View style={styles.participantList}>
                    {participants.map((p, idx) => (
                      <View key={`${p.unqId}-${idx}`} style={styles.participantChip}>
                        <Text style={styles.participantChipText}>
                          {p.userName}
                        </Text>
                        <TouchableOpacity onPress={() => removeParticipant(idx)}>
                          <Ionicons name="close" size={14} color="#888" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </View>

            <View style={{ height: 80 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F6F6" },
  root: { flex: 1 },
  statusBarPlaceholder: {
    height: Platform.OS === "android" ? StatusBar.currentHeight || 0 : 0,
  },

  header: {
    height: 56,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: "700" },
  headerRightIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
  },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 25, paddingTop: 20 },

  centerArea: { alignItems: "center", marginBottom: 25 },
  bigCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    padding: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  bigCircleInner: {
    width: "100%",
    height: "100%",
    borderRadius: 999,
    justifyContent: "center",
    alignItems: "center",
  },
  bigCircleDisabled: { opacity: 0.6 },
  centerText: { marginTop: 18, fontSize: 14 },

  formArea: {},
  inputRow: {
    height: 44,
    backgroundColor: "#FFF",
    borderRadius: 15,
    paddingHorizontal: 15,
    justifyContent: "center",
    marginBottom: 15,
  },
  titleInput: { fontSize: 14 },

  participantBlock: {},
  participantLabel: { fontSize: 12, color: "#5D5D5D", marginBottom: 10 },
  participantRow: { flexDirection: "row", alignItems: "center" },
  participantInputBox: {
    flex: 1,
    height: 44,
    backgroundColor: "#FFF",
    borderRadius: 15,
    paddingHorizontal: 15,
    justifyContent: "center",
    marginRight: 10,
  },
  participantInput: { fontSize: 14 },
  participantAddBtn: {
    width: 44,
    height: 44,
    backgroundColor: "#6930FB",
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },

  participantList: { flexDirection: "row", flexWrap: "wrap", marginTop: 8 },
  participantChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#FFF",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    marginRight: 8,
    marginBottom: 8,
  },
  participantChipText: { fontSize: 12, marginRight: 6 },
});
