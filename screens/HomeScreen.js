import React, { useMemo, useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  SafeAreaView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

const API_BASE_URL = "http://13.209.38.1:8080/api";

export default function HomeScreen({ auth, onPressNewRecording }) {
  const [meetings, setMeetings] = useState([]);
  const [selectedTab, setSelectedTab] = useState("recent");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);

  const requestSeqRef = useRef(0);

  const trimmedQuery = searchQuery.trim();
  const isSearchMode = trimmedQuery.length > 0;

  // =========================
  // helpers
  // =========================
  const formatDate = (isoString) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      if (Number.isNaN(d.getTime())) return "";
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    } catch {
      return "";
    }
  };

  const formatTime = (isoString) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      if (Number.isNaN(d.getTime())) return "";
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      return `${hh}:${mm}`;
    } catch {
      return "";
    }
  };

  const mapStatusByMeetingDate = (meetingDateIso) => {
    if (!meetingDateIso) return "예정";
    const t = new Date(meetingDateIso).getTime();
    if (Number.isNaN(t)) return "예정";
    return t <= Date.now() ? "완료" : "예정";
  };

  // ✅ 응답에서 회의 배열을 "최대한 유연하게" 뽑아내기
  const extractMeetingList = (json) => {
    if (!json) return [];
    const rd = json.resultData;
    if (rd && Array.isArray(rd.meetings)) return rd.meetings; // resultData.meetings
    if (Array.isArray(rd)) return rd; // resultData 가 배열
    if (Array.isArray(json.meetings)) return json.meetings; // 최상위 meetings
    if (json.data && Array.isArray(json.data.meetings)) return json.data.meetings; // data.meetings
    return [];
  };

  // ✅ 어떤 응답이 와도 "절대 throw 안 함"
  const mapResponseToMeetings = (json) => {
    const list = extractMeetingList(json);

    return list.map((item, idx) => {
      const idRaw = item?.id ?? item?.meetingId ?? idx;
      const meetingIdRaw = item?.meetingId ?? item?.id ?? idx;

      const title =
        item?.title ??
        item?.meetingName ??
        item?.meeting_title ??
        "제목 없는 회의";

      const meetingDateIso =
        item?.meetingDate ??
        item?.meeting_dt ??
        item?.dateTime ??
        item?.startAt ??
        "";

      const participants = Array.isArray(item?.participants)
        ? item.participants
        : [];

      const summary = item?.summary ?? item?.meetingSummary ?? item?.aiSummary ?? "";
      const hasSummary = typeof summary === "string" && summary.trim().length > 0;

      return {
        id: String(idRaw),
        meetingId: String(meetingIdRaw),
        title,
        status: mapStatusByMeetingDate(meetingDateIso),
        day: formatDate(meetingDateIso),
        time: formatTime(meetingDateIso),
        attendees: participants.length,
        duration: "",
        tags: hasSummary ? ["회의록", "AI 요약"] : ["회의록"],
      };
    });
  };

  // =========================
  // API
  // =========================
  const fetchRecentMeetings = async () => {
    const mySeq = ++requestSeqRef.current;
    try {
      setLoading(true);
      setError(null);

      const res = await fetch(`${API_BASE_URL}/v1/meeting/list`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`LIST HTTP ${res.status} ${text}`);
      }

      const json = await res.json();
      const mapped = mapResponseToMeetings(json);

      if (mySeq === requestSeqRef.current) setMeetings(mapped);
    } catch (e) {
      console.error(e);
      if (mySeq === requestSeqRef.current) {
        setMeetings([]);
        setError(e?.message || "회의 목록을 불러오는 중 오류가 발생했습니다.");
      }
    } finally {
      if (mySeq === requestSeqRef.current) setLoading(false);
    }
  };

  const fetchSearchMeetings = async (keyword) => {
    const mySeq = ++requestSeqRef.current;
    try {
      setLoading(true);
      setError(null);
      setIsSearching(true);

      const url = `${API_BASE_URL}/v1/meeting/search?keyword=${encodeURIComponent(
        keyword
      )}`;

      const res = await fetch(url, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`SEARCH HTTP ${res.status} ${text}`);
      }

      const json = await res.json();
      const mapped = mapResponseToMeetings(json);

      if (mySeq === requestSeqRef.current) setMeetings(mapped);
    } catch (e) {
      console.error(e);
      if (mySeq === requestSeqRef.current) {
        setMeetings([]);
        setError(e?.message || "검색 중 오류가 발생했습니다.");
      }
    } finally {
      if (mySeq === requestSeqRef.current) {
        setLoading(false);
        setIsSearching(false);
      }
    }
  };

  useEffect(() => {
    fetchRecentMeetings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 디바운스 검색 (입력 후 300ms)
  useEffect(() => {
    const q = trimmedQuery;
    const t = setTimeout(() => {
      if (q.length === 0) {
        fetchRecentMeetings();
        return;
      }
      fetchSearchMeetings(q);
    }, 300);

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmedQuery]);

  // =========================
  // UI data
  // =========================
  const recentMeetings = useMemo(
    () => meetings.filter((m) => m.status === "완료"),
    [meetings]
  );
  const upcomingMeetings = useMemo(
    () => meetings.filter((m) => m.status === "예정"),
    [meetings]
  );

  const recentCount = recentMeetings.length;
  const upcomingCount = upcomingMeetings.length;

  // ✅ 검색 모드에서는 탭 무시
  const meetingsToShow = isSearchMode
    ? meetings
    : selectedTab === "recent"
      ? recentMeetings
      : upcomingMeetings;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.root}>
        <View style={styles.statusBarPlaceholder} />

        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerTitle}>미팅로그</Text>
          </View>

          <TouchableOpacity style={styles.headerRightIcon} onPress={() => {}}>
            <Ionicons name="settings-outline" size={22} color="#111" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 검색 */}
          <View style={styles.searchBarWrapper}>
            <Ionicons name="search" size={18} color="#7A7A7A" />
            <TextInput
              style={styles.searchInput}
              placeholder="회의 검색"
              placeholderTextColor="#B0B0B0"
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              onSubmitEditing={() => {
                const q = searchQuery.trim();
                if (q.length === 0) fetchRecentMeetings();
                else fetchSearchMeetings(q);
              }}
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
          </View>

          {/* 녹음 버튼 */}
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.recordCtaWrapper}
            onPress={() => onPressNewRecording?.()}
          >
            <LinearGradient
              colors={["#6930FB", "#A565F9"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.recordCta}
            >
              <View style={styles.recordIconOuter}>
                <LinearGradient
                  colors={["#6930FB", "#A565F9"]}
                  start={{ x: 1, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.recordIconInner}
                >
                  <Ionicons name="mic" size={18} color="#FFFFFF" />
                </LinearGradient>
              </View>

              <View style={styles.recordTextArea}>
                <Text style={styles.recordTitle}>새 회의 녹음 시작</Text>
                <Text style={styles.recordSub}>터치하여 즉시녹음</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* 카드 2개 */}
          <View style={styles.twoCardsRow}>
            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>AI 요약</Text>
              <Text style={styles.infoCardSub}>
                {upcomingCount}개 회의 대기 중
              </Text>
              <View style={styles.infoCardIconRow}>
                <View style={styles.infoCardIconCircle}>
                  {/* ✅ sparkles 대신 안정적인 아이콘 */}
                  <Ionicons name="bulb-outline" size={18} color="#6930FB" />
                </View>
              </View>
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>회의록</Text>
              <Text style={styles.infoCardSub}>
                총 {meetings.length}개 보관 중
              </Text>
              <View style={styles.infoCardIconRow}>
                <View style={styles.infoCardIconCircle}>
                  <Ionicons
                    name="document-text-outline"
                    size={18}
                    color="#6930FB"
                  />
                </View>
              </View>
            </View>
          </View>

          {/* 탭 */}
          <View style={styles.tabWrapper}>
            <View style={styles.tabBar}>
              <TouchableOpacity
                style={styles.tabItemActive}
                onPress={() => setSelectedTab("recent")}
                disabled={isSearchMode}
              >
                <View
                  style={[
                    styles.tabInnerActive,
                    selectedTab !== "recent" && {
                      borderBottomColor: "transparent",
                    },
                  ]}
                >
                  <View style={styles.tabLabelWrapper}>
                    <Text
                      style={
                        selectedTab === "recent"
                          ? styles.tabLabelActive
                          : styles.tabLabelInactive
                      }
                    >
                      최근 회의
                    </Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{recentCount}</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.tabItemInactive}
                onPress={() => setSelectedTab("upcoming")}
                disabled={isSearchMode}
              >
                <View
                  style={[
                    styles.tabInnerInactive,
                    selectedTab === "upcoming" && {
                      borderBottomWidth: 2,
                      borderBottomColor: "#6930FB",
                    },
                  ]}
                >
                  <View style={styles.tabLabelWrapper}>
                    <Text
                      style={
                        selectedTab === "upcoming"
                          ? styles.tabLabelActive
                          : styles.tabLabelInactive
                      }
                    >
                      예정된 회의
                    </Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{upcomingCount}</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* 로딩/에러 */}
          {loading && (
            <Text style={{ fontSize: 12, color: "#777", marginTop: 10 }}>
              {isSearching ? "검색 중입니다..." : "회의 목록을 불러오는 중입니다..."}
            </Text>
          )}
          {error && !loading && (
            <Text style={{ fontSize: 12, color: "red", marginTop: 10 }}>
              {error}
            </Text>
          )}

          {/* 리스트 */}
          {!loading &&
            meetingsToShow.map((m) => (
              <TouchableOpacity
                key={m.id}
                style={styles.meetingCard}
                onPress={() => {}}
              >
                <View style={styles.meetingRowTop}>
                  <Text style={styles.meetingTitle}>{m.title}</Text>
                  <View
                    style={[
                      styles.meetingStatusChip,
                      m.status === "완료"
                        ? styles.meetingStatusDone
                        : styles.meetingStatusUpcoming,
                    ]}
                  >
                    <Text
                      style={[
                        styles.meetingStatusText,
                        m.status === "완료"
                          ? styles.meetingStatusTextDone
                          : styles.meetingStatusTextUpcoming,
                      ]}
                    >
                      {m.status}
                    </Text>
                  </View>
                </View>

                <View style={styles.meetingRowMiddle}>
                  <View style={styles.iconTextRow}>
                    <Ionicons
                      name="calendar-outline"
                      size={14}
                      color="#5D5D5D"
                    />
                    <Text style={styles.smallMetaText}>{m.day}</Text>
                  </View>
                  <View style={styles.iconTextRow}>
                    <Ionicons
                      name="time-outline"
                      size={14}
                      color="#5D5D5D"
                    />
                    <Text style={styles.smallMetaText}>{m.time}</Text>
                  </View>
                </View>

                <View style={styles.meetingRowMiddle}>
                  <View style={styles.iconTextRow}>
                    <Ionicons
                      name="people-outline"
                      size={14}
                      color="#5D5D5D"
                    />
                    <Text style={styles.smallMetaText}>
                      {m.attendees}명 참석
                    </Text>
                  </View>

                  {!!m.duration && (
                    <Text style={styles.smallMetaText}>{m.duration}</Text>
                  )}
                </View>

                <View style={styles.meetingTagRow}>
                  {m.tags.map((tag, idx) => (
                    <View key={`${m.id}-${idx}`} style={styles.tagChip}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
              </TouchableOpacity>
            ))}

          <View style={{ height: 80 }} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F6F6" },
  root: { flex: 1, backgroundColor: "#F6F6F6" },
  statusBarPlaceholder: { height: 20, width: "100%" },

  header: {
    width: "100%",
    height: 56,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },
  headerLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: 5 },
  headerTitle: {
    fontSize: 20,
    lineHeight: 24,
    color: "#000",
    fontWeight: "700",
  },

  headerRightIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 25,
    paddingTop: 20,
    paddingBottom: 16,
    gap: 25,
  },

  searchBarWrapper: {
    width: "100%",
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: "#E7E7E7",
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 16, color: "#000" },

  recordCtaWrapper: { width: "100%" },
  recordCta: {
    width: "100%",
    padding: 15,
    borderRadius: 500,
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
    shadowColor: "rgba(54,0,190,0.2)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 4,
  },
  recordIconOuter: { padding: 0 },
  recordIconInner: {
    padding: 15,
    borderRadius: 500,
    borderWidth: 1,
    borderColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
  },
  recordTextArea: {
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "flex-start",
    gap: 5,
  },
  recordTitle: { color: "#FFF", fontSize: 16, fontWeight: "700" },
  recordSub: { color: "#F6F6F6", fontSize: 12, fontWeight: "400" },

  twoCardsRow: { flexDirection: "row", gap: 15, width: "100%" },
  infoCard: {
    flex: 1,
    backgroundColor: "#FFF",
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 15,
    gap: 10,
  },
  infoCardTitle: { fontSize: 14, fontWeight: "700", color: "#000" },
  infoCardSub: { fontSize: 12, color: "#5D5D5D" },
  infoCardIconRow: { width: "100%", alignItems: "flex-end" },
  infoCardIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#F3EFFF",
    justifyContent: "center",
    alignItems: "center",
  },

  tabWrapper: { width: "100%" },
  tabBar: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#D1D1D1",
  },
  tabItemActive: { flex: 1 },
  tabItemInactive: { flex: 1 },
  tabInnerActive: {
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: "#6930FB",
    alignItems: "center",
  },
  tabInnerInactive: { paddingVertical: 10, alignItems: "center" },
  tabLabelWrapper: { flexDirection: "row", alignItems: "center", gap: 5 },
  tabLabelActive: { fontSize: 14, color: "#000", fontWeight: "700" },
  tabLabelInactive: { fontSize: 14, color: "#B0B0B0", fontWeight: "700" },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 50,
    backgroundColor: "#6930FB",
  },
  badgeText: { fontSize: 10, color: "#FFF" },

  meetingCard: {
    width: "100%",
    backgroundColor: "#FFF",
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 15,
    marginTop: 10,
    gap: 8,
  },
  meetingRowTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  meetingTitle: { flex: 1, fontSize: 14, fontWeight: "700", color: "#000" },
  meetingStatusChip: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6 },
  meetingStatusDone: { backgroundColor: "#F3F3F3" },
  meetingStatusUpcoming: { backgroundColor: "#A565F9" },
  meetingStatusText: { fontSize: 12 },
  meetingStatusTextDone: { color: "#9C9C9C" },
  meetingStatusTextUpcoming: { color: "#FFF" },

  meetingRowMiddle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  iconTextRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  smallMetaText: { fontSize: 10, color: "#5D5D5D" },

  meetingTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
  },
  tagChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#F6F6F6",
  },
  tagText: { fontSize: 10, color: "#222" },
});
