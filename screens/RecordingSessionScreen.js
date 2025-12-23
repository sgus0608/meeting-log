// screens/RecordingSessionScreen.js
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
  StatusBar,
  Modal,
  Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Audio } from "expo-av";
import { Ionicons } from "@expo/vector-icons";

const BASE_URL = "http://13.209.38.1:8080/api";

function formatDuration(ms) {
  const totalSec = Math.floor((ms || 0) / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const ss = String(totalSec % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
function getFileNameFromUri(uri) {
  if (!uri) return `audio_${Date.now()}.m4a`;
  const parts = uri.split("/");
  const last = parts[parts.length - 1];
  return last || `audio_${Date.now()}.m4a`;
}
function guessMimeType(fileName) {
  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".m4a")) return "audio/m4a";
  if (lower.endsWith(".mp4")) return "audio/mp4";
  if (lower.endsWith(".aac")) return "audio/aac";
  if (lower.endsWith(".wav")) return "audio/wav";
  if (lower.endsWith(".mp3")) return "audio/mpeg";
  return "application/octet-stream";
}

// 안전 sleep
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function RecordingSessionScreen({
  meetingId,
  meetingName = "새 회의 녹음",
  participants = [],
  onExitSession,
  onGoAiSummary, // ✅ OK 누르면 AI 요약 "목록"으로 이동시키는 콜백(탭 전환 등)
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPreparing, setIsPreparing] = useState(true);

  const [isUploading, setIsUploading] = useState(false);

  // ✅ AI 요약 대기 상태
  const [isWaitingAi, setIsWaitingAi] = useState(false);
  const [aiStatusText, setAiStatusText] = useState("");

  // ✅ DONE 모달
  const [doneModalVisible, setDoneModalVisible] = useState(false);

  const [durationMs, setDurationMs] = useState(0);
  const recordingRef = useRef(null);
  const durationText = useMemo(() => formatDuration(durationMs), [durationMs]);

  const exit = () => {
    if (typeof onExitSession === "function") onExitSession();
  };

  useEffect(() => {
    let mounted = true;

    const startRecording = async () => {
      try {
        setIsPreparing(true);

        const perm = await Audio.requestPermissionsAsync();
        if (!perm.granted) {
          Alert.alert("권한 필요", "녹음을 위해 마이크 권한이 필요합니다.");
          exit();
          return;
        }

        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
        });

        const { recording } = await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY,
          (status) => {
            if (!mounted) return;
            if (typeof status?.durationMillis === "number") setDurationMs(status.durationMillis);
            if (typeof status?.isRecording === "boolean") setIsRecording(status.isRecording);
          }
        );

        recordingRef.current = recording;
      } catch (e) {
        console.log("startRecording error:", e);
        Alert.alert("녹음 시작 실패", e?.message || "녹음을 시작할 수 없습니다.");
      } finally {
        if (mounted) setIsPreparing(false);
      }
    };

    startRecording();

    return () => {
      mounted = false;
      (async () => {
        try {
          const rec = recordingRef.current;
          if (rec) {
            const status = await rec.getStatusAsync();
            if (status?.isRecording) await rec.stopAndUnloadAsync();
            else await rec.unloadAsync();
          }
        } catch {}
        recordingRef.current = null;
      })();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTogglePause = async () => {
    try {
      const rec = recordingRef.current;
      if (!rec) return;

      const status = await rec.getStatusAsync();
      if (status?.isRecording) {
        await rec.pauseAsync();
        setIsRecording(false);
      } else {
        await rec.startAsync();
        setIsRecording(true);
      }
    } catch (e) {
      console.log("toggle pause error:", e);
      Alert.alert("처리 실패", e?.message || "일시정지/재개에 실패했습니다.");
    }
  };

  /**
   * ✅ 오디오 업로드
   * - HTTP 200 OK + resultCode(또는 code) === 2000 이면 성공 처리
   */
  const uploadAudio = async ({ meetingId: mid, uri }) => {
    if (!mid) throw new Error("meetingId가 없습니다.");
    if (!uri) throw new Error("녹음 파일 URI가 없습니다.");

    const fileName = getFileNameFromUri(uri);
    const mimeType = guessMimeType(fileName);

    const form = new FormData();
    form.append("file", { uri, name: fileName, type: mimeType });

    const res = await fetch(`${BASE_URL}/v1/meeting/${mid}/audio`, {
      method: "POST",
      body: form,
    });

    const rawText = await res.text().catch(() => "");
    if (!res.ok) throw new Error(`업로드 HTTP ${res.status} ${res.statusText}\n${rawText}`);

    let data = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      throw new Error(`업로드 응답 JSON 파싱 실패\n${rawText}`);
    }

    // ✅ 성공 조건: 2000
    const resultCode = data?.resultCode ?? data?.code ?? data?.resultStatus?.code;
    const normalized = typeof resultCode === "string" ? Number(resultCode) : resultCode;

    if (normalized !== 2000) {
      const msg =
        data?.resultMsg ||
        data?.message ||
        data?.resultStatus?.message ||
        "오디오 업로드 실패";
      throw new Error(`${msg} (code: ${resultCode})`);
    }

    return data;
  };

  // ✅ 요약 상태 조회 (GET /v1/meeting/{id})
  // meetingState: DONE / FAILED / PROCESSING / READY / CREATED ... 형태 가정
  const fetchMeetingState = async (mid) => {
    const res = await fetch(`${BASE_URL}/v1/meeting/${mid}`);
    const rawText = await res.text().catch(() => "");
    if (!res.ok) throw new Error(`상태 조회 HTTP ${res.status}\n${rawText}`);

    let json = null;
    try {
      json = rawText ? JSON.parse(rawText) : null;
    } catch {
      throw new Error(`상태 조회 JSON 파싱 실패\n${rawText}`);
    }

    const data = json?.resultData ?? json ?? {};
    return String(data?.meetingState || data?.status || "");
  };

  // ✅ DONE 될 때까지 폴링
  const waitForAiDone = async (mid) => {
    const intervalMs = 2000; // 2초마다 확인
    const timeoutMs = 180000; // 3분 타임아웃

    const startedAt = Date.now();
    setAiStatusText("AI 요약 생성 중...");

    while (true) {
      const elapsed = Date.now() - startedAt;
      if (elapsed > timeoutMs) {
        throw new Error("AI 요약이 아직 완료되지 않았습니다. 잠시 후 AI 탭에서 확인해주세요.");
      }

      const state = await fetchMeetingState(mid);
      console.log("🧠 AI meetingState =", state);

      if (state === "DONE") return;

      if (state === "FAILED") {
        throw new Error("AI 요약 생성에 실패했습니다. AI 탭에서 다시 시도해주세요.");
      }

      // PROCESSING / READY / CREATED 등
      setAiStatusText(state === "PROCESSING" ? "AI 분석 중..." : "AI 작업 대기 중...");
      await sleep(intervalMs);
    }
  };

  const handleStop = async () => {
    if (isUploading || isWaitingAi) return;

    try {
      const rec = recordingRef.current;
      if (!rec) return;

      const status = await rec.getStatusAsync();
      if (status?.isRecording) await rec.stopAndUnloadAsync();
      else await rec.unloadAsync();

      const uri = rec.getURI();
      recordingRef.current = null;
      setIsRecording(false);

      // 1) 업로드
      setIsUploading(true);
      await uploadAudio({ meetingId, uri });
      setIsUploading(false);

      // 2) DONE 될 때까지 대기
      setIsWaitingAi(true);
      await waitForAiDone(String(meetingId));
      setIsWaitingAi(false);

      // 3) DONE 모달 띄우기 -> OK에서 AI 목록 이동
      setDoneModalVisible(true);
    } catch (e) {
      console.log("stop/upload/wait error:", e);
      setIsUploading(false);
      setIsWaitingAi(false);
      Alert.alert("AI 요약", e?.message || "다시 시도해주세요.");
    }
  };

  const headerStatusText = isUploading
    ? "업로드 중"
    : isWaitingAi
    ? "AI 분석 중"
    : isPreparing
    ? "준비 중"
    : isRecording
    ? "녹음 중"
    : "일시정지";

  // ✅ OK 누르면 AI 요약 "목록"으로 이동
  const okToAiList = () => {
    setDoneModalVisible(false);
    if (typeof onGoAiSummary === "function") onGoAiSummary(); // meetingId 없이 호출 -> 목록으로
    else exit();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.root}>
        <View style={styles.statusBarPlaceholder} />

        {/* ✅ DONE 모달 */}
        <Modal visible={doneModalVisible} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>AI 요약이 완료되었습니다</Text>
              <Text style={styles.modalDesc}>OK를 누르면 AI 요약 목록으로 이동합니다.</Text>

              <Pressable style={styles.modalOkBtn} onPress={okToAiList}>
                <LinearGradient
                  colors={["#6930FB", "#A565F9"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.modalOkGradient}
                >
                  <Text style={styles.modalOkText}>OK</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </View>
        </Modal>

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={exit}
            disabled={isUploading || isWaitingAi}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={24} color="#111" />
          </TouchableOpacity>

          <Text style={styles.headerTitle} numberOfLines={1}>
            새 회의 녹음
          </Text>

          <View style={styles.headerRight}>
            <View style={styles.recDot} />
            <Text style={styles.recText}>{headerStatusText}</Text>
            <Text style={styles.recDuration}>{durationText}</Text>
          </View>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.meetingInfoBox}>
            <View style={styles.meetingTitleBox}>
              <Text style={styles.meetingTitle} numberOfLines={2}>
                {meetingName}
                {meetingId != null ? `  (#${meetingId})` : ""}
              </Text>
            </View>

            <View style={styles.participantBlock}>
              <Text style={styles.participantLabel}>참석자</Text>
              <View style={styles.participantChips}>
                {participants.length === 0 ? (
                  <Text style={styles.participantEmpty}>참석자가 없습니다.</Text>
                ) : (
                  participants.map((p, idx) => (
                    <View key={`${p.unqId}-${idx}`} style={styles.participantChip}>
                      <Text style={styles.participantChipText} numberOfLines={1}>
                        {p.userName}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>
          </View>

          {/* ✅ AI 대기 표시 카드 */}
          {isWaitingAi && (
            <View style={styles.waitCard}>
              <ActivityIndicator />
              <Text style={styles.waitText}>{aiStatusText || "AI 분석 중..."}</Text>
            </View>
          )}

          <LinearGradient colors={["#6930FB", "#A565F9"]} style={styles.recControl}>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={handleTogglePause}
              disabled={isPreparing || isUploading || isWaitingAi}
              activeOpacity={0.85}
            >
              {isPreparing ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Ionicons name={isRecording ? "pause" : "play"} size={20} color="#FFF" />
              )}
            </TouchableOpacity>

            <View style={styles.controlCenterText}>
              <Text style={styles.controlTitle} numberOfLines={1}>
                {isUploading
                  ? "업로드 중..."
                  : isWaitingAi
                  ? "AI 분석 중..."
                  : isPreparing
                  ? "준비 중..."
                  : isRecording
                  ? "녹음 중"
                  : "일시 정지"}
              </Text>
              <Text style={styles.controlSubtitle}>{durationText}</Text>
            </View>

            <TouchableOpacity
              style={[styles.controlButton, styles.endButton]}
              disabled={isPreparing || isUploading || isWaitingAi}
              activeOpacity={0.85}
              onPress={() => {
                Alert.alert("녹음 종료", "정말 종료하고 업로드할까요?", [
                  { text: "취소", style: "cancel" },
                  { text: "종료", style: "destructive", onPress: handleStop },
                ]);
              }}
            >
              {isUploading || isWaitingAi ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Ionicons name="stop" size={18} color="#FFF" />
              )}
            </TouchableOpacity>
          </LinearGradient>

          <View style={{ height: 70 }} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F6F6" },
  root: { flex: 1, backgroundColor: "#F6F6F6" },
  statusBarPlaceholder: {
    height: Platform.OS === "android" ? StatusBar.currentHeight || 0 : 0,
  },

  // Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalCard: { width: "100%", backgroundColor: "#FFF", borderRadius: 16, padding: 16 },
  modalTitle: { fontSize: 16, fontWeight: "800", color: "#111" },
  modalDesc: { marginTop: 8, fontSize: 12, color: "#555", lineHeight: 18 },
  modalOkBtn: { marginTop: 14 },
  modalOkGradient: { height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  modalOkText: { color: "#FFF", fontWeight: "800", fontSize: 14 },

  header: { height: 56, paddingHorizontal: 16, flexDirection: "row", alignItems: "center" },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", fontSize: 18, fontWeight: "800", color: "#111" },
  headerRight: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", width: 120 },
  recDot: { width: 8, height: 8, borderRadius: 999, backgroundColor: "#F37984", marginRight: 6 },
  recText: { fontSize: 10, fontWeight: "800", color: "#F37984", marginRight: 6 },
  recDuration: { fontSize: 10, fontWeight: "800", color: "#F37984" },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },

  meetingInfoBox: { marginBottom: 18 },
  meetingTitleBox: { backgroundColor: "#FFFFFF", borderRadius: 14, padding: 12, marginBottom: 14 },
  meetingTitle: { fontSize: 14, color: "#111", fontWeight: "600" },

  participantBlock: { marginBottom: 6 },
  participantLabel: { fontSize: 12, color: "#5D5D5D", marginBottom: 10 },
  participantChips: { flexDirection: "row", flexWrap: "wrap" },
  participantEmpty: {
    fontSize: 12,
    color: "#999",
    backgroundColor: "#FFF",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
  participantChip: {
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    marginRight: 8,
    marginBottom: 8,
    maxWidth: "100%",
  },
  participantChipText: { fontSize: 12, color: "#111" },

  waitCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  waitText: { marginLeft: 10, fontSize: 12, color: "#333", fontWeight: "600" },

  recControl: {
    flexDirection: "row",
    borderRadius: 999,
    padding: 14,
    alignItems: "center",
    shadowColor: "#3600BE",
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    shadowOpacity: 0.2,
    elevation: 6,
  },
  controlButton: {
    backgroundColor: "rgba(0,0,0,0.12)",
    borderRadius: 999,
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.8)",
  },
  controlCenterText: { flex: 1, paddingHorizontal: 12 },
  controlTitle: { fontSize: 16, fontWeight: "800", color: "#FFF" },
  controlSubtitle: { fontSize: 12, color: "#EDEDED", marginTop: 2 },
  endButton: { backgroundColor: "rgba(251,48,177,0.45)" },
});
