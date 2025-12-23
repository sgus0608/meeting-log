// screens/LoginScreen.js
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const API_BASE_URL = "http://13.209.38.1:8080";

export default function LoginScreen({ onLoginSuccess }) {
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!userId || !password) {
      Alert.alert("알림", "아이디와 비밀번호를 입력해주세요.");
      return;
    }

    try {
      setLoading(true);

      const res = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, password }),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        console.log("HTTP error:", res.status, txt);
        Alert.alert("로그인 실패", "서버 오류가 발생했습니다.");
        return;
      }

      const json = await res.json();
      console.log("login response:", json);

      if (json?.resultStatus?.code !== 2000) {
        Alert.alert(
          "로그인 실패",
          json?.resultStatus?.message || "아이디/비밀번호를 확인해주세요."
        );
        return;
      }

      const data = json?.resultData;

      if (!data || !data.accessToken) {
        Alert.alert("로그인 실패", "토큰 정보가 없습니다.");
        return;
      }

      console.log("🔥 로그인 성공! App으로 전달:", data);

      onLoginSuccess?.({
        tokenType: data.tokenType,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        accessTokenExpiresIn: data.accessTokenExpiresIn,
      });
    } catch (e) {
      console.error("login exception:", e);
      Alert.alert("네트워크 오류", "서버 연결에 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={["#6930FB", "#A565F9"]} style={styles.gradient}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* ✅ 보라색 배경 위(카드 위)에 미팅로그 이미지 + 로고 */}
        <View style={styles.logoWrapper}>
          {/* 미팅로그 이미지 (추가) */}
          <Image
            source={require("../assets/meetinglog.png")}
            style={styles.meetingImage}
            resizeMode="contain"
          />

          {/* 기존 로고 */}
          <Image
            source={require("../assets/logo.png")}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>

        <View style={styles.card}>
          <View style={styles.cardInner}>
            <TextInput
              style={styles.input}
              placeholder="아이디 (userId)"
              placeholderTextColor="#AAAAAA"
              value={userId}
              onChangeText={setUserId}
              autoCapitalize="none"
            />
            <TextInput
              style={styles.input}
              placeholder="비밀번호"
              placeholderTextColor="#AAAAAA"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />

            <TouchableOpacity
              style={styles.loginButton}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#6930FB" />
              ) : (
                <Text style={styles.loginButtonText}>로그인</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.footerText}>© 2025 MeetingLog</Text>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  container: {
    flex: 1,
    paddingTop: 84,
    paddingBottom: 32,
    justifyContent: "flex-end",
    alignItems: "center",
  },

  // ✅ 이미지 영역
  logoWrapper: {
    alignItems: "center",
    marginBottom: 40,
  },

  // ✅ 미팅로그 이미지 (추가)
  meetingImage: {
    width: 220,
    height: 160,
    marginBottom: 20,

    // 살짝 떠 보이게 (선택)
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },

  // 기존 로고
  logoImage: {
    width: 90,
    height: 47,
  },

  card: {
    width: 360,
    maxWidth: "95%",
    backgroundColor: "#F6F6F6",
    borderTopLeftRadius: 50,
    borderTopRightRadius: 50,
    overflow: "hidden",
  },
  cardInner: {
    paddingHorizontal: 25,
    paddingVertical: 40,
    alignItems: "center",
    width: "100%",
  },
  input: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: "#111827",
    marginBottom: 14,
  },
  loginButton: {
    width: "100%",
    backgroundColor: "#6930FB",
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center",
    marginTop: 12,
  },
  loginButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  footerText: {
    marginTop: 20,
    fontSize: 11,
    color: "#EBD8FF",
    textAlign: "center",
  },
});
