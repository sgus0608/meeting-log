// screens/MeetingDetailScreen.js
import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StatusBar,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

// ✅ legacy API 유지
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

const BASE_URL = "http://13.209.38.1:8080/api";

// ✅ 노션 parentPageUrl 하드코딩
const NOTION_PARENT_PAGE_URL =
  "https://www.notion.so/2bb4154a56c9802ba0faf991c907530c?source=copy_link";

/**
 * ✅ 변경점(원래 UI 유지)
 * - meeting null 가드(에러 방지)
 * - 공유 버튼: POST /v1/meeting/notion/{meetingId} with { parentPageUrl }
 * - CTA: onPressAskAi 호출
 * - 서버 응답 필드 호환 매핑 유지
 */
export default function MeetingDetailScreen({ meetingId, onBack, onPressAskAi }) {
  const [meeting, setMeeting] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("summary"); // summary | transcript | audio
  const [sharing, setSharing] = useState(false);

  const todayStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }, []);

  // ✅ ISO("2025-12-21T05:25:05.091Z") 형태도 화면용 date/time으로 변환
  const splitIsoToDateTime = (iso) => {
    try {
      if (!iso || typeof iso !== "string" || !iso.includes("T")) {
        return { meetingDate: iso || "", meetingTime: "" };
      }
      const d = new Date(iso);
      const y = d.getFullYear();
      const mo = String(d.getMonth() + 1).padStart(2, "0");
      const da = String(d.getDate()).padStart(2, "0");
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      return { meetingDate: `${y}-${mo}-${da}`, meetingTime: `${hh}:${mm}` };
    } catch {
      return { meetingDate: "", meetingTime: "" };
    }
  };

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${BASE_URL}/v1/meeting/${meetingId}`);
        const rawText = await res.text().catch(() => "");

        if (!res.ok) throw new Error(`HTTP ${res.status}\n${rawText}`);

        let json = null;
        try {
          json = rawText ? JSON.parse(rawText) : null;
        } catch (e) {
          throw new Error(`JSON 파싱 실패\n${rawText}`);
        }

        const data = json?.resultData ?? json ?? {};

        // ✅ 서버 필드 호환 (search response 형태도 고려)
        const isoCandidate = data?.meetingDate || data?.date || null;
        const { meetingDate, meetingTime } = splitIsoToDateTime(
          typeof isoCandidate === "string" ? isoCandidate : ""
        );

        const participantsArr = Array.isArray(data?.participants) ? data.participants : null;

        const mapped = {
          ...data,
          meetingId: data?.meetingId ?? data?.id ?? String(meetingId),

          meetingName: data?.meetingName ?? data?.title ?? `회의 ${meetingId}`,
          meetingSummary: data?.meetingSummary ?? data?.summary ?? "",
          transcript: data?.transcript ?? data?.transcription ?? "",

          meetingState: data?.meetingState ?? data?.status ?? "",

          meetingDate:
            (typeof data?.meetingDate === "string" && !data.meetingDate.includes("T")
              ? data.meetingDate
              : "") ||
            data?.meetingDateStr ||
            meetingDate ||
            "",
          meetingTime: data?.meetingTime || meetingTime || "",

          participantCount:
            data?.participantCount ?? (participantsArr ? participantsArr.length : 0) ?? 0,

          meetingDuration: data?.meetingDuration ?? data?.duration ?? 0,

          keyPoints: data?.keyPoints ?? [],
          actionItems: data?.actionItems ?? [],

          _raw: data,
        };

        setMeeting(mapped);
      } catch (e) {
        console.log("❌ 회의 상세 조회 실패:", e);
        setError(e?.message || "회의 상세 정보를 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    };

    if (meetingId) fetchDetail();
  }, [meetingId]);

  const formatTimeLabel = (timeStr) => {
    if (!timeStr) return "";
    const parts = String(timeStr).split(":");
    if (parts.length < 2) return String(timeStr);

    let hour = parseInt(parts[0], 10);
    const minute = parts[1];
    if (isNaN(hour)) return String(timeStr);

    const isPm = hour >= 12;
    if (hour === 0) hour = 12;
    else if (hour > 12) hour -= 12;

    return `${isPm ? "오후" : "오전"} ${hour}:${minute}`;
  };

  const formatDurationLabel = (duration) => {
    const d = Number(duration);
    if (!d || d <= 0) return "";
    if (d < 60) return `${d}분`;
    const h = Math.floor(d / 60);
    const m = d % 60;
    if (m === 0) return `${h}시간`;
    return `${h}시간 ${m}분`;
  };

  const formatDateLabel = (meetingDate) => {
    if (!meetingDate) return "";
    if (meetingDate === todayStr) return "오늘";
    return meetingDate;
  };

  const getStateLabel = (state) => {
    if (!state) return "";
    switch (state) {
      case "DONE":
        return "완료";
      case "PROCESSING":
        return "요약 중";
      case "FAILED":
        return "실패";
      case "READY":
      case "CREATED":
        return "대기";
      default:
        return state;
    }
  };

  const getStateBadgeStyle = (state) => {
    switch (state) {
      case "DONE":
        return { bg: "#EAF7F1", text: "#14A06F" };
      case "PROCESSING":
        return { bg: "#EEF3FF", text: "#5677FC" };
      case "FAILED":
        return { bg: "#FFECEC", text: "#D32F2F" };
      default:
        return { bg: "#F3F3F3", text: "#666666" };
    }
  };

  // ✅ 공유 API 호출
  const handleShare = async () => {
    if (!meetingId) return;
    if (sharing) return;

    const url = `${BASE_URL}/v1/meeting/notion/${meetingId}`;

    try {
      setSharing(true);

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parentPageUrl: NOTION_PARENT_PAGE_URL }),
      });

      const rawText = await res.text().catch(() => "");

      console.log("📡 Share url:", url);
      console.log("📡 Share status:", res.status);
      console.log("📡 Share raw:", rawText);

      if (!res.ok) throw new Error(`HTTP ${res.status}\n${rawText}`);

      Alert.alert("공유 완료", "노션으로 공유 요청을 전송했습니다.");
    } catch (e) {
      console.log("❌ 공유 실패:", e);
      Alert.alert("공유 실패", e?.message || "공유 요청 중 오류가 발생했습니다.");
    } finally {
      setSharing(false);
    }
  };

  // ✅ 녹음 파일 다운로드
  const handleDownloadAudio = async () => {
    if (!meetingId) return;

    const url = `${BASE_URL}/v1/meeting/${meetingId}/file-download`;

    try {
      const fileUri = FileSystem.documentDirectory + `meeting-${meetingId}.mp3`;

      console.log("🎧 downloading from:", url);
      const downloadRes = await FileSystem.downloadAsync(url, fileUri);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloadRes.uri);
      } else {
        Alert.alert("다운로드 완료", `파일이 저장되었습니다.\n경로: ${downloadRes.uri}`);
      }
    } catch (e) {
      console.log("❌ 녹음본 다운로드 실패:", e);
      Alert.alert("다운로드 실패", "녹음 파일을 다운로드하는 중 오류가 발생했습니다.");
    }
  };

  const renderBodyByTab = () => {
    if (!meeting) return null;

    const keyPoints = Array.isArray(meeting.keyPoints)
      ? meeting.keyPoints.filter((kp) => !!kp)
      : [];

    const actionItemsRaw = Array.isArray(meeting.actionItems)
      ? meeting.actionItems.filter((ai) => !!ai)
      : [];

    const hasActionItems =
      actionItemsRaw.length > 0 &&
      !(actionItemsRaw.length === 1 && actionItemsRaw[0] === "빈 응답");

    if (activeTab === "summary") {
      return (
        <View style={styles.contentCard}>
          <View style={styles.contentInner}>
            <View style={styles.sectionTitleRow}>
              <MaterialCommunityIcons
                name="lightning-bolt-outline"
                size={16}
                color="#6930FB"
              />
              <Text style={styles.contentTitle}>AI 한 줄 요약</Text>
            </View>

            <Text style={styles.contentText}>
              {meeting.meetingSummary ||
                "아직 생성된 AI 요약이 없습니다. 요약 생성 후 이 영역에 표시됩니다."}
            </Text>

            {keyPoints.length > 0 && (
              <View style={{ marginTop: 16 }}>
                <Text style={styles.subSectionTitle}>핵심 포인트</Text>
                {keyPoints.map((kp, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{kp}</Text>
                  </View>
                ))}
              </View>
            )}

            {hasActionItems && (
              <View style={{ marginTop: 16 }}>
                <Text style={styles.subSectionTitle}>Action Items</Text>
                {actionItemsRaw.map((ai, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <Text style={styles.bulletDot}>•</Text>
                    <Text style={styles.bulletText}>{ai}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      );
    }

    if (activeTab === "transcript") {
      return (
        <View style={styles.contentCard}>
          <View style={styles.contentInner}>
            <View style={styles.sectionTitleRow}>
              <Ionicons name="document-text-outline" size={16} color="#6930FB" />
              <Text style={styles.contentTitle}>전사본</Text>
            </View>

            <Text style={styles.contentText}>
              {meeting.transcript ||
                "아직 생성된 전사본이 없습니다. 전사본 생성 후 이 영역에 표시됩니다."}
            </Text>
          </View>
        </View>
      );
    }

    // audio tab
    return (
      <View style={styles.contentCard}>
        <View style={styles.contentInner}>
          <View style={styles.sectionTitleRow}>
            <Ionicons name="headset-outline" size={16} color="#6930FB" />
            <Text style={styles.contentTitle}>녹음</Text>
          </View>

          <Text style={styles.contentText}>녹음 재생 및 하이라이트 기능은 아직 준비 중입니다.</Text>

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={handleDownloadAudio}
            style={styles.audioDownloadBtn}
          >
            <Ionicons name="download-outline" size={18} color="#6930FB" />
            <Text style={styles.audioDownloadText}>녹음 파일 다운로드</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ✅ meeting null-safe (여기서부터는 meeting이 있어야 함)
  const dateLabel = meeting ? formatDateLabel(meeting.meetingDate) : "";
  const timeLabel = meeting ? formatTimeLabel(meeting.meetingTime) : "";
  const durationLabel = meeting ? formatDurationLabel(meeting.meetingDuration) : "";
  const stateLabel = meeting ? getStateLabel(meeting.meetingState) : "";
  const participants = meeting?.participantCount ?? 0;

  const badge = meeting
    ? getStateBadgeStyle(meeting.meetingState)
    : { bg: "#F3F3F3", text: "#666" };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} activeOpacity={0.8} style={styles.backButton}>
          <Ionicons name="chevron-back" size={22} color="#111" />
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
          {meeting?.meetingName || `회의 ID ${meetingId}`}
        </Text>

        <TouchableOpacity onPress={() => {}} activeOpacity={0.8} style={styles.headerIconBtn}>
          <Ionicons name="ellipsis-horizontal" size={18} color="#111" />
        </TouchableOpacity>
      </View>

      {/* ✅ meeting null 가드(여기서 완전히 막아줌) */}
      {loading ? (
        <View style={styles.loadingFull}>
          <ActivityIndicator size="small" color="#6930FB" />
          <Text style={styles.loadingText}>회의 상세 정보를 불러오는 중...</Text>
        </View>
      ) : error ? (
        <View style={styles.loadingFull}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : !meeting ? (
        <View style={styles.loadingFull}>
          <ActivityIndicator size="small" color="#6930FB" />
          <Text style={styles.loadingText}>데이터 준비 중...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Info Card */}
          <View style={styles.infoCard}>
            <View style={styles.infoRowTop}>
              <View style={styles.infoLeft}>
                {!!dateLabel && (
                  <View style={styles.metaItem}>
                    <Ionicons name="calendar-outline" size={14} color="#5D5D5D" />
                    <Text style={styles.metaText}>{dateLabel}</Text>
                  </View>
                )}
                {!!timeLabel && (
                  <View style={styles.metaItem}>
                    <Ionicons name="time-outline" size={14} color="#5D5D5D" />
                    <Text style={styles.metaText}>{timeLabel}</Text>
                  </View>
                )}
              </View>

              {!!stateLabel && (
                <View style={[styles.stateBadge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.stateBadgeText, { color: badge.text }]}>
                    {stateLabel}
                  </Text>
                </View>
              )}
            </View>

            {(participants || durationLabel) && (
              <View style={styles.infoRowBottom}>
                <View style={{ flex: 1 }}>
                  {!!participants && (
                    <View style={styles.metaItem}>
                      <Ionicons name="people-outline" size={14} color="#5D5D5D" />
                      <Text style={styles.infoSubText}>{participants}명 참석</Text>
                    </View>
                  )}
                </View>

                {!!durationLabel && (
                  <View style={styles.metaItem}>
                    <Ionicons name="stopwatch-outline" size={14} color="#5D5D5D" />
                    <Text style={styles.infoSubText}>{durationLabel}</Text>
                  </View>
                )}
              </View>
            )}

            {/* Actions */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.actionButton, sharing && { opacity: 0.6 }]}
                activeOpacity={0.85}
                onPress={handleShare}
                disabled={sharing}
              >
                <Ionicons name="share-outline" size={16} color="#111" />
                <Text style={styles.actionText}>{sharing ? "공유중" : "공유"}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                activeOpacity={0.85}
                onPress={handleDownloadAudio}
              >
                <Ionicons name="download-outline" size={16} color="#111" />
                <Text style={styles.actionText}>다운</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                activeOpacity={0.85}
                onPress={() => Alert.alert("편집", "TODO: 편집 기능 연결")}
              >
                <Ionicons name="create-outline" size={16} color="#111" />
                <Text style={styles.actionText}>편집</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Audio Bar (UI only) */}
          <LinearGradient
            colors={["#6930FB", "#A565F9"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.audioSummaryBar}
          >
            <View style={styles.audioIconWrapper}>
              <Ionicons name="play" size={18} color="#FFFFFF" />
            </View>

            <View style={styles.audioInfo}>
              <View style={styles.audioProgressBg}>
                <View style={styles.audioProgressValue} />
              </View>
              <View style={styles.audioTimeRow}>
                <Text style={styles.audioTimeText}>00:00</Text>
                <Text style={styles.audioTimeText}>{durationLabel || "길이 정보 없음"}</Text>
              </View>
            </View>
          </LinearGradient>

          {/* Tabs */}
          <View style={styles.tabHeaderRow}>
            <TouchableOpacity
              style={[styles.tabHeaderItem, activeTab === "summary" && styles.tabHeaderItemActive]}
              onPress={() => setActiveTab("summary")}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.tabHeaderText,
                  activeTab === "summary"
                    ? styles.tabHeaderTextActive
                    : styles.tabHeaderTextInactive,
                ]}
              >
                AI 요약
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tabHeaderItem,
                activeTab === "transcript" && styles.tabHeaderItemActive,
              ]}
              onPress={() => setActiveTab("transcript")}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.tabHeaderText,
                  activeTab === "transcript"
                    ? styles.tabHeaderTextActive
                    : styles.tabHeaderTextInactive,
                ]}
              >
                전사본
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabHeaderItem, activeTab === "audio" && styles.tabHeaderItemActive]}
              onPress={() => setActiveTab("audio")}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.tabHeaderText,
                  activeTab === "audio"
                    ? styles.tabHeaderTextActive
                    : styles.tabHeaderTextInactive,
                ]}
              >
                녹음
              </Text>
            </TouchableOpacity>
          </View>

          {renderBodyByTab()}

          {/* ✅ CTA: onPressAskAi */}
          <View style={styles.bottomCtaWrapper}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => onPressAskAi?.({ meetingId: String(meetingId), meeting })}
            >
              <LinearGradient
                colors={["#6930FB", "#A565F9"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.bottomCta}
              >
                <Ionicons name="sparkles-outline" size={18} color="#FFFFFF" />
                <Text style={styles.bottomCtaText}>AI 인사이트 & 질문하기</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <View style={{ height: 24 }} />
        </ScrollView>
      )}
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
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 10,
  },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 24, paddingTop: 10 },

  loadingFull: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 8, fontSize: 12, color: "#5D5D5D" },
  errorText: { fontSize: 12, color: "#D32F2F" },

  infoCard: { padding: 15, borderRadius: 15, backgroundColor: "#FFFFFF", marginBottom: 16 },

  infoRowTop: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  infoLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },

  metaItem: { flexDirection: "row", alignItems: "center", gap: 6, marginRight: 10 },
  metaText: { fontSize: 11, color: "#5D5D5D" },

  stateBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  stateBadgeText: { fontSize: 11, fontWeight: "700" },

  infoRowBottom: { flexDirection: "row", alignItems: "center", marginTop: 4, marginBottom: 10 },
  infoSubText: { fontSize: 11, color: "#5D5D5D" },

  actionRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  actionButton: {
    flex: 1,
    minHeight: 36,
    marginHorizontal: 4,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E5E5",
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionText: { fontSize: 13, color: "#111", fontWeight: "600" },

  audioSummaryBar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    padding: 14,
    marginBottom: 16,
  },
  audioIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.7)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  audioInfo: { flex: 1 },
  audioProgressBg: {
    height: 6,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.45)",
    overflow: "hidden",
    marginBottom: 8,
  },
  audioProgressValue: {
    height: "100%",
    width: "40%",
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.9)",
  },
  audioTimeRow: { flexDirection: "row", justifyContent: "space-between" },
  audioTimeText: { fontSize: 12, color: "#FFFFFF", fontWeight: "600" },

  tabHeaderRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#D1D1D1",
    marginBottom: 10,
  },
  tabHeaderItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabHeaderItemActive: { borderBottomColor: "#6930FB" },
  tabHeaderText: { fontSize: 14, fontWeight: "700" },
  tabHeaderTextActive: { color: "#000000" },
  tabHeaderTextInactive: { color: "#B0B0B0" },

  contentCard: {
    marginTop: 10,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    paddingVertical: 15,
    paddingHorizontal: 12,
  },
  contentInner: { paddingHorizontal: 6 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 },

  contentTitle: { fontSize: 13, fontWeight: "700", color: "#000000" },
  subSectionTitle: { fontSize: 12, fontWeight: "700", color: "#000000", marginBottom: 6 },

  contentText: { fontSize: 12, color: "#222222", lineHeight: 18 },

  bulletRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 4 },
  bulletDot: { fontSize: 12, marginRight: 6, marginTop: 0, color: "#6930FB" },
  bulletText: { flex: 1, fontSize: 12, color: "#222222", lineHeight: 18 },

  audioDownloadBtn: {
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#F3EFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  audioDownloadText: { fontSize: 13, fontWeight: "700", color: "#6930FB" },

  bottomCtaWrapper: { marginTop: 18 },
  bottomCta: {
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    shadowColor: "rgba(54, 0, 190, 0.2)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 4,
  },
  bottomCtaText: { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },
});
