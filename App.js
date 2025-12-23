// App.js
import React, { useEffect, useState, useCallback } from "react";
import {
  SafeAreaView,
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Platform,
  StatusBar,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import LoginScreen from "./screens/LoginScreen";
import HomeScreen from "./screens/HomeScreen";
import RecordingStartScreen from "./screens/RecordingStartScreen";
import RecordingSessionScreen from "./screens/RecordingSessionScreen";
import AiSummaryScreen from "./screens/AiSummaryScreen";
import MeetingDetailScreen from "./screens/MeetingDetailScreen";
import AiAskScreen from "./screens/AiAskScreen";

function AppSplash() {
  return (
    <View style={styles.splashRoot}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      <LinearGradient
        colors={["#6930FB", "#A565F9"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.splashGradient}
      >
        <View style={styles.splashCenterWrap}>
          <Text style={styles.splashTitle}>미팅로그</Text>
        </View>
      </LinearGradient>
    </View>
  );
}

function BottomTabBar({ currentTab, onTabPress }) {
  const tabs = [
    { key: "home", label: "홈", icon: "home-outline", iconActive: "home" },
    { key: "record", label: "녹음", icon: "mic-outline", iconActive: "mic" },
    { key: "ai", label: "AI요약", icon: "bulb-outline", iconActive: "bulb" },
  ];

  return (
    <View style={styles.tabBarContainer}>
      {tabs.map((t) => {
        const isActive = currentTab === t.key;
        const iconName = isActive ? t.iconActive : t.icon;
        const color = isActive ? "#000000" : "#B0B0B0";

        return (
          <TouchableOpacity
            key={t.key}
            style={styles.tabItem}
            onPress={() => onTabPress(t.key)}
            activeOpacity={0.8}
          >
            <View style={styles.tabIconBox}>
              <Ionicons name={iconName} size={22} color={color} />
            </View>
            <Text style={[styles.tabLabel, { color }]}>{t.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  const [auth, setAuth] = useState(null);
  const [currentTab, setCurrentTab] = useState("home");
  const [isRecordingSession, setIsRecordingSession] = useState(false);

  // AI 흐름
  const [aiDetailMeetingId, setAiDetailMeetingId] = useState(null);
  const [aiAskMeetingId, setAiAskMeetingId] = useState(null);
  const [aiAskMeeting, setAiAskMeeting] = useState(null);

  const [recordingSessionInfo, setRecordingSessionInfo] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), 1200);
    return () => clearTimeout(t);
  }, []);

  const handleLoginSuccess = (data) => setAuth(data);

  const handleStartRecordingSession = (meetingId, payload) => {
    setRecordingSessionInfo({
      meetingId: String(meetingId),
      meetingName: payload?.meetingName ?? "새 회의 녹음",
      participants: payload?.participants ?? [],
    });
    setIsRecordingSession(true);
  };

  const handleExitRecordingSession = () => {
    setIsRecordingSession(false);
    setRecordingSessionInfo(null);
  };

  // ✅ 요약 완료 후: AI 탭 "목록"으로만 이동 (상세 X)
  const handleGoAiSummaryFromRecording = useCallback(() => {
    // record 세션 정리
    setIsRecordingSession(false);
    setRecordingSessionInfo(null);

    // AI 탭으로 이동
    setCurrentTab("ai");

    // ✅ 무조건 목록으로
    setAiDetailMeetingId(null);
    setAiAskMeetingId(null);
    setAiAskMeeting(null);
  }, []);

  const openAiAsk = ({ meetingId, meeting }) => {
    setAiAskMeetingId(String(meetingId));
    setAiAskMeeting(meeting || null);
  };
  const closeAiAsk = () => {
    setAiAskMeetingId(null);
    setAiAskMeeting(null);
  };

  if (showSplash) return <AppSplash />;

  if (!auth) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      </SafeAreaView>
    );
  }

  let ScreenComponent = null;

  if (currentTab === "home") {
    ScreenComponent = (
      <HomeScreen
        auth={auth}
        onPressNewRecording={() => {
          setCurrentTab("record");
          setIsRecordingSession(false);
          setRecordingSessionInfo(null);
        }}
      />
    );
  } else if (currentTab === "record") {
    ScreenComponent = isRecordingSession ? (
      <RecordingSessionScreen
        meetingId={recordingSessionInfo?.meetingId}
        meetingName={recordingSessionInfo?.meetingName}
        participants={recordingSessionInfo?.participants}
        onExitSession={handleExitRecordingSession}
        onGoAiSummary={handleGoAiSummaryFromRecording} // ✅ DONE 후 OK 누르면 "AI 목록" 이동
      />
    ) : (
      <RecordingStartScreen onStartRecordingSession={handleStartRecordingSession} />
    );
  } else if (currentTab === "ai") {
    if (aiAskMeetingId) {
      ScreenComponent = (
        <AiAskScreen meetingId={aiAskMeetingId} meeting={aiAskMeeting} onBack={closeAiAsk} />
      );
    } else if (aiDetailMeetingId) {
      ScreenComponent = (
        <MeetingDetailScreen
          meetingId={aiDetailMeetingId}
          onBack={() => setAiDetailMeetingId(null)}
          onPressAskAi={({ meetingId, meeting }) => openAiAsk({ meetingId, meeting })}
        />
      );
    } else {
      ScreenComponent = (
        <AiSummaryScreen onPressMeeting={(meetingId) => setAiDetailMeetingId(String(meetingId))} />
      );
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F6F6F6" }}>
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1 }}>{ScreenComponent}</View>

        <BottomTabBar
          currentTab={currentTab}
          onTabPress={(tab) => {
            setCurrentTab(tab);

            if (tab !== "record") {
              setIsRecordingSession(false);
              setRecordingSessionInfo(null);
            }
            if (tab !== "ai") {
              setAiDetailMeetingId(null);
              closeAiAsk();
            }
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  splashRoot: { flex: 1, backgroundColor: "#6930FB" },
  splashGradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight || 0 : 0,
  },
  splashCenterWrap: { alignItems: "center", justifyContent: "center" },
  splashTitle: { color: "#FFFFFF", fontSize: 20, lineHeight: 24, fontWeight: "400" },

  tabBarContainer: {
    flexDirection: "row",
    paddingTop: 6,
    paddingBottom: Platform.OS === "ios" ? 14 : 8,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#EFEFEF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 10,
  },
  tabItem: { flex: 1, alignItems: "center", justifyContent: "center" },
  tabIconBox: { width: 28, height: 28, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  tabLabel: { fontSize: 12, lineHeight: 18, fontWeight: "400" },
});
