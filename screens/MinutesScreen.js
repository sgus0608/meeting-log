// screens/MinutesScreen.js
import React, { useState, useMemo } from "react";
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
} from "react-native";

export default function MinutesScreen() {
  // 🔧 타입스크립트 제네릭 제거 (JS에서는 이렇게만 써야 함)
  const [orderType, setOrderType] = useState("all"); // "all" | "date"
  const [search, setSearch] = useState("");

  const minutes = [
    {
      id: "1",
      title: "정글 동선 전략 회의",
      dateLabel: "오늘",
      timeLabel: "오후 2:00",
      attendees: 3,
      duration: "1시간 30분",
      tags: ["성과 리뷰", "녹음", "AI 요약"],
      hasAiSummary: true,
      hasRecording: true,
      status: "완료",
    },
    {
      id: "2",
      title: "정글 동선 전략 회의",
      dateLabel: "오늘",
      timeLabel: "오후 2:00",
      attendees: 3,
      duration: "1시간 30분",
      tags: ["성과 리뷰", "녹음", "AI 요약"],
      hasAiSummary: true,
      hasRecording: true,
      status: "완료",
    },
    {
      id: "3",
      title: "협곡 포지션 회의",
      dateLabel: "오늘",
      timeLabel: "오후 4:00",
      attendees: 4,
      duration: "1시간",
      tags: ["브레인스토밍"],
      hasAiSummary: false,
      hasRecording: true,
      status: "대기중",
    },
  ];

  const filteredMinutes = useMemo(() => {
    const base = minutes.filter((m) =>
      m.title.toLowerCase().includes(search.toLowerCase())
    );
    if (orderType === "date") {
      return [...base].sort((a, b) => a.timeLabel.localeCompare(b.timeLabel));
    }
    return base;
  }, [orderType, search]); // minutes는 상수라 dependencies에서 빼도 됨

  const totalCount = minutes.length;
  const summaryCount = minutes.filter((m) => m.hasAiSummary).length;
  const recordCount = minutes.filter((m) => m.hasRecording).length;
  const waitingCount = minutes.filter((m) => m.status === "대기중").length;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.root}>
        {/* status bar placeholder */}
        <View style={styles.statusBarPlaceholder} />

        {/* 헤더 */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>회의록</Text>
          <View style={styles.headerRightIcon}>
            <View style={styles.headerRightInnerBox} />
          </View>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 검색 바 */}
          <View style={styles.searchBarWrapper}>
            <View style={styles.searchIconBox} />
            <TextInput
              style={styles.searchInput}
              placeholder="회의록 검색"
              placeholderTextColor="#B0B0B0"
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {/* 정렬/필터 라인 */}
          <View style={styles.filterRow}>
            <TouchableOpacity
              style={styles.filterItem}
              onPress={() => setOrderType("all")}
            >
              <View style={styles.filterIconBox} />
              <Text style={styles.filterLabel}>전체</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.filterItem}
              onPress={() => setOrderType("date")}
            >
              <View style={styles.filterIconBox} />
              <Text style={styles.filterLabel}>날짜순</Text>
            </TouchableOpacity>
          </View>

          {/* 요약 카드 4개 */}
          <View style={styles.statCardsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>전체</Text>
              <View style={styles.statIconPlaceholder} />
              <Text style={styles.statValue}>
                <Text style={styles.statValueNumber}>{totalCount}</Text>
                <Text style={styles.statValueUnit}>건</Text>
              </Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>AI 요약</Text>
              <View style={styles.statIconPlaceholder} />
              <Text style={styles.statValue}>
                <Text style={styles.statValueNumber}>{summaryCount}</Text>
                <Text style={styles.statValueUnit}>건</Text>
              </Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>녹음</Text>
              <View style={styles.statIconPlaceholder} />
              <Text style={styles.statValue}>
                <Text style={styles.statValueNumber}>{recordCount}</Text>
                <Text style={styles.statValueUnit}>건</Text>
              </Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statLabel}>대기중</Text>
              <View style={styles.statIconPlaceholder} />
              <Text style={styles.statValue}>
                <Text style={styles.statValueNumber}>{waitingCount}</Text>
                <Text style={styles.statValueUnit}>건</Text>
              </Text>
            </View>
          </View>

          {/* 구분선 + 타이틀 */}
          <View style={styles.divider} />
          <Text style={styles.listTitle}>회의록 목록</Text>

          {/* 회의록 카드 리스트 */}
          {filteredMinutes.map((m) => (
            <TouchableOpacity
              key={m.id}
              style={styles.minuteCard}
              activeOpacity={0.9}
              onPress={() => {
                // TODO: 상세보기 이동
              }}
            >
              {/* 제목 + 뱃지 */}
              <View style={styles.minuteTopRow}>
                <Text style={styles.minuteTitle}>{m.title}</Text>
                <View style={styles.chipRowRight}>
                  {m.hasAiSummary && (
                    <View style={[styles.chip, styles.chipAi]}>
                      <View style={styles.chipIconSmall} />
                      <Text style={[styles.chipText, styles.chipTextAi]}>
                        AI 요약
                      </Text>
                    </View>
                  )}
                  {m.hasRecording && (
                    <View style={[styles.chip, styles.chipRecord]}>
                      <View style={styles.chipIconSmall} />
                      <Text style={[styles.chipText, styles.chipTextRecord]}>
                        녹음파일
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* 날짜/시간 */}
              <View style={styles.minuteMetaRow}>
                <View style={styles.iconTextRow}>
                  <View style={styles.smallIconBox} />
                  <Text style={styles.metaText}>{m.dateLabel}</Text>
                </View>
                <View style={styles.iconTextRow}>
                  <View style={styles.smallIconBox} />
                  <Text style={styles.metaText}>{m.timeLabel}</Text>
                </View>
              </View>

              {/* 참석자/시간 */}
              <View style={styles.minuteMetaRow}>
                <Text style={[styles.metaText, { flex: 1 }]}>
                  {m.attendees}명 참석
                </Text>
                <Text style={styles.metaText}>{m.duration}</Text>
              </View>

              {/* 태그들 */}
              <View style={styles.tagsRow}>
                {m.tags.map((tag) => (
                  <View key={tag} style={styles.tagChip}>
                    <Text style={styles.tagChipText}>{tag}</Text>
                  </View>
                ))}
                {m.hasRecording && (
                  <View style={styles.tagChip}>
                    <Text
                      style={[styles.tagChipText, styles.tagChipTextRecord]}
                    >
                      녹음
                    </Text>
                  </View>
                )}
                {m.hasAiSummary && (
                  <View style={styles.tagChip}>
                    <Text style={[styles.tagChipText, styles.tagChipTextAi]}>
                      AI 요약
                    </Text>
                  </View>
                )}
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
  safe: {
    flex: 1,
    backgroundColor: "#F6F6F6",
  },
  root: {
    flex: 1,
    backgroundColor: "#F6F6F6",
  },
  statusBarPlaceholder: {
    height: 20,
  },
  header: {
    height: 56,
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    color: "#000",
    fontWeight: "700",
  },
  headerRightIcon: {
    width: 24,
    height: 24,
    justifyContent: "center",
    alignItems: "center",
  },
  headerRightInnerBox: {
    width: 18,
    height: 18,
    backgroundColor: "#000",
  },

  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 25,
    paddingTop: 20,
    paddingBottom: 16,
    gap: 20,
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
  searchIconBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    backgroundColor: "#B0B0B0",
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#000",
  },

  filterRow: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "flex-end",
  },
  filterItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  filterIconBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    backgroundColor: "#5D5D5D",
  },
  filterLabel: {
    fontSize: 12,
    color: "#5D5D5D",
  },

  statCardsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  statCard: {
    flexBasis: "24%",
    flexGrow: 1,
    paddingHorizontal: 10,
    paddingVertical: 15,
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "flex-start",
    gap: 10,
  },
  statLabel: {
    fontSize: 12,
    color: "#5D5D5D",
  },
  statIconPlaceholder: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: "#E0E0E0",
  },
  statValue: {
    alignSelf: "stretch",
    textAlign: "right",
  },
  statValueNumber: {
    fontSize: 18,
    color: "#000",
    fontWeight: "700",
  },
  statValueUnit: {
    fontSize: 12,
    color: "#000",
    fontWeight: "700",
  },

  divider: {
    height: 1,
    backgroundColor: "#D1D1D1",
    marginTop: 5,
  },
  listTitle: {
    marginTop: 5,
    fontSize: 14,
    fontWeight: "700",
    color: "#000",
  },

  minuteCard: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 15,
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    gap: 8,
  },
  minuteTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  minuteTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: "#000",
  },
  chipRowRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: 5,
    backgroundColor: "#F6F6F6",
  },
  chipAi: {
    backgroundColor: "#F6F6F6",
  },
  chipRecord: {
    backgroundColor: "#F6F6F6",
  },
  chipIconSmall: {
    width: 12,
    height: 12,
    borderRadius: 3,
    backgroundColor: "#5677FC",
  },
  chipText: {
    fontSize: 10,
  },
  chipTextAi: {
    color: "#5677FC",
  },
  chipTextRecord: {
    color: "#3CCB92",
  },

  minuteMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconTextRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  smallIconBox: {
    width: 12,
    height: 12,
    borderRadius: 3,
    backgroundColor: "#5D5D5D",
  },
  metaText: {
    fontSize: 10,
    color: "#5D5D5D",
  },

  tagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  tagChip: {
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: 5,
    backgroundColor: "#F6F6F6",
  },
  tagChipText: {
    fontSize: 10,
    color: "#222",
  },
  tagChipTextRecord: {
    color: "#3CCB92",
  },
  tagChipTextAi: {
    color: "#5677FC",
  },
});
