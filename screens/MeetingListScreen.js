import React from "react";
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from "react-native";

const MOCK_MEETINGS = [
  { id: "1", title: "페이롤 미팅", datetime: "2025-11-25 10:00", attendees: "김팀장, 이대리, 임상현" },
  { id: "2", title: "총무타임 기획", datetime: "2025-11-26 14:00", attendees: "박PM, 임상현" },
];

export default function MeetingListScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <FlatList
        data={MOCK_MEETINGS}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate("MeetingDetail", { meetingId: item.id })}
          >
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.meta}>{item.datetime}</Text>
            <Text style={styles.meta}>참석자: {item.attendees}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#f3f4f6" },
  card: { backgroundColor: "#fff", padding: 16, borderRadius: 12, marginBottom: 12 },
  title: { fontSize: 16, fontWeight: "600" },
  meta: { fontSize: 13, color: "#6b7280" },
});
