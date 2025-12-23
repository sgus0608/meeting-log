import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  StatusBar,
  Platform,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

const MOCK_ACTION_ITEMS = [
  {
    id: "a1",
    title: "PoC 시나리오 정리",
    meetingTitle: "페이롤 미팅",
    dueDate: "2025-12-05",
    status: "TODO",
  },
  {
    id: "a2",
    title: "2차 인증 기획",
    meetingTitle: "총무타임",
    dueDate: "2025-12-10",
    status: "ING",
  },
];

function getStatusStyle(status) {
  const s = String(status || "").toUpperCase();
  if (s === "DONE" || s === "COMPLETE") {
    return { label: "완료", bg: "#EAF7F1", text: "#14A06F", icon: "checkmark-circle-outline" };
  }
  if (s === "ING" || s === "IN_PROGRESS") {
    return { label: "진행", bg: "#EEF3FF", text: "#5677FC", icon: "play-circle-outline" };
  }
  return { label: "할 일", bg: "#F3F3F3", text: "#666666", icon: "list-circle-outline" };
}

export default function ActionItemListScreen() {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return MOCK_ACTION_ITEMS;
    return MOCK_ACTION_ITEMS.filter((it) => {
      return (
        String(it.title || "").toLowerCase().includes(q) ||
        String(it.meetingTitle || "").toLowerCase().includes(q) ||
        String(it.dueDate || "").toLowerCase().includes(q) ||
        String(it.status || "").toLowerCase().includes(q)
      );
    });
  }, [query]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Action Items</Text>

        <TouchableOpacity style={styles.headerIconBtn} onPress={() => {}} activeOpacity={0.8}>
          <Ionicons name="options-outline" size={20} color="#111" />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color="#7A7A7A" />
        <TextInput
          style={styles.searchInput}
          placeholder="할 일 검색 (제목/미팅/마감일/상태)"
          placeholderTextColor="#B0B0B0"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery("")} activeOpacity={0.7}>
            <Ionicons name="close-circle" size={18} color="#B0B0B0" />
          </TouchableOpacity>
        )}
      </View>

      {/* List */}
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>검색 결과가 없습니다.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const st = getStatusStyle(item.status);

          return (
            <TouchableOpacity activeOpacity={0.9} onPress={() => {}} style={styles.card}>
              {/* Top row */}
              <View style={styles.cardTopRow}>
                <Text style={styles.title} numberOfLines={1}>
                  {item.title}
                </Text>

                <View style={[styles.statusChip, { backgroundColor: st.bg }]}>
                  <Ionicons name={st.icon} size={14} color={st.text} />
                  <Text style={[styles.statusText, { color: st.text }]}>{st.label}</Text>
                </View>
              </View>

              {/* Meta */}
              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <MaterialCommunityIcons name="account-group-outline" size={14} color="#5D5D5D" />
                  <Text style={styles.metaText}>미팅: {item.meetingTitle}</Text>
                </View>

                <View style={styles.metaItem}>
                  <Ionicons name="calendar-outline" size={14} color="#5D5D5D" />
                  <Text style={styles.metaText}>마감일: {item.dueDate}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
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

  searchBox: {
    marginHorizontal: 20,
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 15,
    backgroundColor: "#E7E7E7",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 14, color: "#000000" },

  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },

  card: {
    backgroundColor: "#FFFFFF",
    padding: 15,
    borderRadius: 15,
    marginBottom: 12,
  },

  cardTopRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { flex: 1, fontSize: 15, fontWeight: "700", color: "#000000" },

  statusChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusText: { fontSize: 11, fontWeight: "700" },

  metaRow: { marginTop: 10, gap: 8 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 12, color: "#5D5D5D" },

  emptyBox: {
    padding: 20,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    marginTop: 10,
  },
  emptyText: { fontSize: 12, color: "#777" },
});
