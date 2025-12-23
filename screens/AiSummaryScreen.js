// screens/AiSummaryScreen.js
import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  StatusBar,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

// TODO: 나중에 env / 공통 API 유틸로 분리
const BASE_URL = "http://13.209.38.1:8080/api";

export default function AiSummaryScreen({ onPressMeeting }) {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // 검색어
  const [keyword, setKeyword] = useState("");

  // ✅ 검색 디바운스 타이머
  const debounceRef = useRef(null);

  // ✅ 레이스 방지용 (키워드 useEffect가 첫 렌더에 바로 fetchList 덮지 않도록)
  const didMountRef = useRef(false);

  // ✅ 요청 레이스 방지: 가장 마지막 요청만 반영
  const requestSeqRef = useRef(0);

  // 오늘 날짜 (간단 비교용)
  const todayStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }, []);

  /** ✅ 공통: 응답 파싱 유틸 (text -> json) */
  const safeParseJson = (rawText) => {
    if (!rawText) return null;
    try {
      return JSON.parse(rawText);
    } catch (e) {
      return null;
    }
  };

  /** ✅ 서버 응답에서 list 뽑기 (배열/페이지/content/meetings 등) */
  const extractList = (json) => {
    if (!json) return [];

    // ✅ { resultData: { meetings: [...] } }
    if (Array.isArray(json?.resultData?.meetings)) return json.resultData.meetings;

    // 1) { resultData: [...] }
    if (Array.isArray(json?.resultData)) return json.resultData;

    // 2) { resultData: { content: [...] } }
    if (Array.isArray(json?.resultData?.content)) return json.resultData.content;

    // 3) 서버가 그냥 배열을 반환하는 경우
    if (Array.isArray(json)) return json;

    // 4) 혹시 { content: [...] } 로 바로 오는 경우
    if (Array.isArray(json?.content)) return json.content;

    return [];
  };

  /** ✅ 비즈니스 코드 성공 판별 (서버가 0 또는 2000을 성공으로 쓰는 케이스 대응) */
  const isBizOk = (code) => code == null || code === 2000 || code === 0;

  /** ✅ 서버 응답(검색 응답) -> 화면에서 쓰는 meeting 형태로 매핑 */
  const mapMeeting = (m) => {
    // meetingDate가 ISO("2025-12-21T05:25:05.091Z") 형태면 화면용으로 분리
    const iso = m?.meetingDate;

    let meetingDate = "";
    let meetingTime = "";

    if (iso) {
      const d = new Date(iso);
      const y = d.getFullYear();
      const mo = String(d.getMonth() + 1).padStart(2, "0");
      const da = String(d.getDate()).padStart(2, "0");
      meetingDate = `${y}-${mo}-${da}`;
      meetingTime = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }

    const participants = Array.isArray(m?.participants) ? m.participants : [];

    return {
      // key / 상세 이동에 쓰는 값
      meetingId: m?.meetingId ?? m?.id,

      // 화면 렌더링에 쓰는 필드명으로 통일
      meetingName: m?.title ?? m?.meetingName ?? "제목 없는 회의",
      meetingSummary: m?.summary ?? m?.meetingSummary ?? "",
      participantCount: m?.participantCount ?? participants.length ?? 0,

      // 서버가 state를 안 주면 summary 유무로 추정
      meetingState: m?.meetingState ?? (m?.summary ? "DONE" : "PROCESSING"),

      meetingDate: m?.meetingDate && typeof m.meetingDate === "string" && m.meetingDate.includes("T") ? meetingDate : m?.meetingDate ?? meetingDate,
      meetingTime: m?.meetingTime ?? meetingTime,

      // duration이 서버에 없으면 0 처리
      meetingDuration: m?.meetingDuration ?? 0,

      // 혹시 상세에서 필요할 수 있는 원본도 보관(선택)
      _raw: m,
    };
  };

  /** ✅ 기존 전체 목록 API */
  const fetchList = async () => {
    const seq = ++requestSeqRef.current;

    try {
      setLoading(true);
      setError(null);

      const res = await fetch(`${BASE_URL}/v1/meeting/list`);
      const rawText = await res.text().catch(() => "");

      console.log("📡 /v1/meeting/list status:", res.status);
      console.log("📡 /v1/meeting/list raw:", rawText);

      if (!res.ok) throw new Error(`HTTP ${res.status}\n${rawText}`);

      const json = safeParseJson(rawText);
      if (!json && rawText) throw new Error(`JSON 파싱 실패\n${rawText}`);

      const bizCode = json?.resultStatus?.code;
      if (!isBizOk(bizCode)) {
        const msg = json?.resultStatus?.message || "회의 목록 조회 실패";
        throw new Error(`${msg} (code: ${bizCode})`);
      }

      const list = extractList(json);
      const mapped = (Array.isArray(list) ? list : []).map(mapMeeting);

      if (seq === requestSeqRef.current) setMeetings(mapped);
    } catch (e) {
      console.log("❌ 회의 목록 조회 실패 (/list):", e);
      if (seq === requestSeqRef.current) {
        setMeetings([]);
        setError(e?.message || "회의 목록을 불러오지 못했습니다.");
      }
    } finally {
      if (seq === requestSeqRef.current) setLoading(false);
    }
  };

  /** ✅ 검색 API */
  const fetchSearch = async (keywordParam) => {
    const seq = ++requestSeqRef.current;

    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (keywordParam) params.append("keyword", keywordParam);

      const url = `${BASE_URL}/v1/meeting/search?${params.toString()}`;
      const res = await fetch(url);
      const rawText = await res.text().catch(() => "");

      console.log("📡 /v1/meeting/search url:", url);
      console.log("📡 /v1/meeting/search status:", res.status);
      console.log("📡 /v1/meeting/search raw:", rawText);

      if (!res.ok) throw new Error(`HTTP ${res.status}\n${rawText}`);

      const json = safeParseJson(rawText);
      if (!json && rawText) throw new Error(`JSON 파싱 실패\n${rawText}`);

      const bizCode = json?.resultStatus?.code;
      if (!isBizOk(bizCode)) {
        const msg = json?.resultStatus?.message || "회의 검색 실패";
        throw new Error(`${msg} (code: ${bizCode})`);
      }

      const list = extractList(json);
      const mapped = (Array.isArray(list) ? list : []).map(mapMeeting);

      if (seq === requestSeqRef.current) setMeetings(mapped);
    } catch (e) {
      console.log("❌ 회의 목록 조회 실패 (/search):", e);
      if (seq === requestSeqRef.current) {
        setMeetings([]);
        setError(e?.message || "회의 목록을 불러오지 못했습니다.");
      }
    } finally {
      if (seq === requestSeqRef.current) setLoading(false);
    }
  };

  // ✅ 첫 진입: 전체 목록 1회
  useEffect(() => {
    fetchList().finally(() => {
      didMountRef.current = true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ 입력하면 자동 검색(디바운스)
  useEffect(() => {
    if (!didMountRef.current) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      const k = keyword.trim();

      // 원하면 2글자 미만은 목록 유지(추천)
      // if (k.length > 0 && k.length < 2) return;

      if (!k) fetchList();
      else fetchSearch(k);
    }, 350);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);

  // DONE + meetingSummary 있는 회의 = '완료 요약'
  const completedWithSummaryCount = useMemo(
    () => meetings.filter((m) => m.meetingState === "DONE" && !!m.meetingSummary).length,
    [meetings]
  );

  // 최근 요약: summary 있는 회의 수
  const recentSummaryCount = useMemo(() => meetings.filter((m) => !!m.meetingSummary).length, [meetings]);

  const waitingSummaryCount = useMemo(
    () => meetings.filter((m) => !m.meetingSummary && m.meetingState === "PROCESSING").length,
    [meetings]
  );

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

  // 엔터로도 검색되게(디바운스 기다리지 않게)
  const handleSubmitSearch = () => {
    const k = keyword.trim();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!k) fetchList();
    else fetchSearch(k);
  };

  const handleClearSearch = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setKeyword(""); // keyword useEffect가 fetchList 처리
  };

  const renderContent = () => {
    if (loading) {
      return (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#6930FB" />
          <Text style={styles.loadingText}>회의 목록을 불러오는 중...</Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      );
    }

    if (!meetings.length) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>등록된 회의가 없습니다.</Text>
        </View>
      );
    }

    return (
      <>
        {meetings.map((item) => {
          const hasSummary = !!item.meetingSummary;
          const hasRecording = item.meetingState !== "CREATED";
          const dateLabel = formatDateLabel(item.meetingDate);
          const timeLabel = formatTimeLabel(item.meetingTime);
          const durationLabel = formatDurationLabel(item.meetingDuration);

          return (
            <TouchableOpacity
              key={String(item.meetingId)}
              activeOpacity={0.9}
              onPress={() => onPressMeeting?.(item.meetingId)}
            >
              <View style={styles.meetingCard}>
                <View style={styles.meetingHeaderRow}>
                  <Text style={styles.meetingTitle} numberOfLines={1}>
                    {item.meetingName || "제목 없는 회의"}
                  </Text>

                  <View style={styles.meetingBadgesRow}>
                    <View style={[styles.badge, styles.badgeGrayBg]}>
                      <Text style={styles.badgeGrayText}>{getStateLabel(item.meetingState)}</Text>
                    </View>

                    {hasSummary && (
                      <View style={[styles.badge, styles.badgeBlueBg]}>
                        <View style={styles.badgeDotBlue} />
                        <Text style={styles.badgeBlueText}>AI 요약</Text>
                      </View>
                    )}

                    {hasRecording && (
                      <View style={[styles.badge, styles.badgeGreenBg]}>
                        <View style={styles.badgeDotGreen} />
                        <Text style={styles.badgeGreenText}>녹음파일</Text>
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.meetingMetaRow}>
                  <View style={styles.metaItem}>
                    <Ionicons name="calendar-outline" size={14} color="#5D5D5D" />
                    <Text style={styles.metaText}>{dateLabel}</Text>
                  </View>

                  {!!timeLabel && (
                    <View style={styles.metaItem}>
                      <Ionicons name="time-outline" size={14} color="#5D5D5D" />
                      <Text style={styles.metaText}>{timeLabel}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.meetingMetaRow}>
                  <View style={styles.metaItem}>
                    <Ionicons name="people-outline" size={14} color="#5D5D5D" />
                    <Text style={styles.metaText}>{item.participantCount ?? 0}명 참석</Text>
                  </View>

                  {!!durationLabel && <Text style={styles.metaText}>{durationLabel}</Text>}
                </View>

                {hasSummary && (
                  <View style={styles.previewBox}>
                    <View style={styles.previewHeaderRow}>
                      <Ionicons name="sparkles-outline" size={14} color="#5677FC" />
                      <Text style={styles.previewHeaderText}>AI 요약 미리보기</Text>
                    </View>
                    <Text style={styles.previewText} numberOfLines={3} ellipsizeMode="tail">
                      {item.meetingSummary}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      {/* 헤더 */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>AI 요약</Text>
        <TouchableOpacity style={styles.headerIconBtn} onPress={() => {}} activeOpacity={0.8}>
          <Ionicons name="settings-outline" size={20} color="#111" />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 검색 */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color="#7A7A7A" />
          <TextInput
            style={styles.searchInput}
            placeholder="요약 검색"
            placeholderTextColor="#B0B0B0"
            value={keyword}
            onChangeText={setKeyword}
            onSubmitEditing={handleSubmitSearch}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {keyword.length > 0 && (
            <TouchableOpacity onPress={handleClearSearch} activeOpacity={0.7}>
              <Ionicons name="close-circle" size={18} color="#B0B0B0" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>AI 요약 대기 중 ({waitingSummaryCount}건)</Text>
          <Text style={styles.sectionSubTitle}>녹음된 회의들의 요약을 생성할 수 있습니다.</Text>
        </View>

        <View style={[styles.sectionBlock, styles.statsRow]}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>완료 요약</Text>
            <View style={styles.statIconCircle}>
              <Ionicons name="checkmark-done" size={16} color="#6930FB" />
            </View>
            <Text style={styles.statValue}>
              <Text style={styles.statValueNumber}>{completedWithSummaryCount}</Text>
              <Text style={styles.statValueUnit}>건</Text>
            </Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>최근 요약</Text>
            <View style={styles.statIconCircle}>
              <Ionicons name="sparkles-outline" size={16} color="#6930FB" />
            </View>
            <Text style={styles.statValue}>
              <Text style={styles.statValueNumber}>{recentSummaryCount}</Text>
              <Text style={styles.statValueUnit}>건</Text>
            </Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statLabel}>정확도</Text>
            <View style={styles.statIconCircle}>
              <Ionicons name="analytics-outline" size={16} color="#6930FB" />
            </View>
            <Text style={styles.statValue}>
              <Text style={styles.statValueNumber}>65</Text>
              <Text style={styles.statValueUnit}>%</Text>
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>회의록 목록</Text>
        </View>

        <View style={styles.sectionBlock}>{renderContent()}</View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F6F6F6" },

  header: {
    height: 56,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? (StatusBar.currentHeight || 0) : 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontSize: 20, fontWeight: "700", color: "#000000" },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 25, paddingBottom: 24 },

  sectionBlock: { marginTop: 25 },

  searchBox: {
    marginTop: 25,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#ECECEC",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  searchInput: { flex: 1, fontSize: 16, color: "#000000", paddingVertical: 0 },

  sectionTitle: { fontSize: 14, fontWeight: "700", color: "#000000", marginBottom: 4 },
  sectionSubTitle: { fontSize: 12, color: "#5D5D5D" },

  statsRow: { flexDirection: "row", justifyContent: "space-between" },
  statCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 15,
    marginHorizontal: 5,
  },
  statLabel: { fontSize: 12, color: "#5D5D5D", marginBottom: 6 },
  statIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: "#F3EFFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
    alignSelf: "flex-end",
  },
  statValue: { textAlign: "right" },
  statValueNumber: { fontSize: 18, fontWeight: "700", color: "#000000" },
  statValueUnit: { fontSize: 12, fontWeight: "700", color: "#000000", marginLeft: 2 },

  divider: { marginTop: 25, height: 1, backgroundColor: "#D1D1D1" },

  meetingCard: { marginTop: 15, backgroundColor: "#FFFFFF", borderRadius: 15, padding: 15 },
  meetingHeaderRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  meetingTitle: { flex: 1, fontSize: 14, fontWeight: "700", color: "#000000" },
  meetingBadgesRow: { flexDirection: "row", alignItems: "center" },

  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 8,
    marginLeft: 6,
  },
  badgeBlueBg: { backgroundColor: "#F6F6F6" },
  badgeGreenBg: { backgroundColor: "#F6F6F6" },
  badgeGrayBg: { backgroundColor: "#F6F6F6" },

  badgeDotBlue: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#5677FC", marginRight: 4 },
  badgeDotGreen: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#3CCB92", marginRight: 4 },
  badgeBlueText: { fontSize: 10, color: "#5677FC" },
  badgeGreenText: { fontSize: 10, color: "#3CCB92" },
  badgeGrayText: { fontSize: 10, color: "#5D5D5D" },

  meetingMetaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 10, color: "#5D5D5D" },

  previewBox: { marginTop: 12, borderRadius: 12, backgroundColor: "#F6F6F6", padding: 12 },
  previewHeaderRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 },
  previewHeaderText: { fontSize: 10, color: "#5677FC", fontWeight: "700" },
  previewText: { fontSize: 12, color: "#222222", lineHeight: 18 },

  loadingBox: { marginTop: 15, paddingVertical: 20, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 8, fontSize: 12, color: "#5D5D5D" },
  errorBox: { marginTop: 15, padding: 15, borderRadius: 10, backgroundColor: "#FFECEC" },
  errorText: { fontSize: 12, color: "#D32F2F" },
  emptyBox: { marginTop: 15, padding: 15, borderRadius: 10, backgroundColor: "#F6F6F6", alignItems: "center" },
  emptyText: { fontSize: 12, color: "#5D5D5D" },
});
