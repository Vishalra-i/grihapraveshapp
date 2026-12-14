import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, ROLE_LABELS } from "@/lib/format";
import type { StaffUser } from "@/lib/types";
import { colors, spacing } from "@/lib/theme";
import { Badge, Card, Field, Notice, PrimaryButton } from "./ui";

type Props = {
  // Required for the superadmin (the store being managed). Store managers leave it out and use their own store.
  storeId?: string;
  // Only the superadmin can add store managers. Store managers can add associates.
  canCreateManager: boolean;
};

type RoleChoice = "associate" | "storeManager";

export function StaffPanel({ storeId, canCreateManager }: Props) {
  const { token, user } = useAuth();
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add-user form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<RoleChoice>("associate");
  const [tempPassword, setTempPassword] = useState("");
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState("");

  // Password reset for one user at a time
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");

  const query = storeId ? `?storeId=${encodeURIComponent(storeId)}` : "";

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const result = await api<{ users: StaffUser[] }>(`/api/store-users${query}`, { token });
      setStaff(result.users);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [token, query]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  async function addUser() {
    setFormError("");
    setNotice("");
    if (!name.trim() || !email.trim()) return setFormError("Enter a name and email.");
    if (tempPassword.length < 12) return setFormError("Temporary password must be at least 12 characters.");
    if (!storeId && user?.role === "superadmin") return setFormError("Choose a store first.");

    setAdding(true);
    try {
      const result = await api<{ user: StaffUser }>("/api/store-users", {
        method: "POST",
        token,
        body: {
          name: name.trim(),
          email: email.trim(),
          role,
          temporaryPassword: tempPassword,
          ...(storeId ? { storeId } : {}),
        },
      });
      setNotice(`${result.user.name} was added. They must change the temporary password at first sign-in.`);
      setName("");
      setEmail("");
      setTempPassword("");
      setRole("associate");
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function toggleActive(person: StaffUser) {
    setBusyId(person.id);
    setNotice("");
    try {
      await api(`/api/store-users/${person.id}`, { method: "PATCH", token, body: { isActive: !person.isActive } });
      setNotice(person.isActive ? `${person.name} has been deactivated and signed out.` : `${person.name} can sign in again.`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function submitReset(person: StaffUser) {
    if (resetPassword.length < 12) return setError("Temporary password must be at least 12 characters.");
    setBusyId(person.id);
    try {
      await api(`/api/store-users/${person.id}`, { method: "PATCH", token, body: { newPassword: resetPassword } });
      setNotice(`Password reset for ${person.name}. They must change it at next sign-in.`);
      setResetId(null);
      setResetPassword("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  const canCreateAnyRole = canCreateManager;

  return (
    <View style={{ gap: spacing.md }}>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {notice ? <Notice kind="success">{notice}</Notice> : null}

      <Card>
        <Text style={styles.cardTitle}>Add a staff member</Text>
        {formError ? <Notice kind="error">{formError}</Notice> : null}
        <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
        <View style={styles.choiceRow}>
          <Choice label="Associate" active={role === "associate"} onPress={() => setRole("associate")} />
          {canCreateAnyRole ? (
            <Choice label="Store manager" active={role === "storeManager"} onPress={() => setRole("storeManager")} />
          ) : null}
        </View>
        <Field
          label="Temporary password"
          value={tempPassword}
          onChangeText={setTempPassword}
          secureTextEntry
          hint="At least 12 characters. Share it privately; they will set their own."
        />
        <PrimaryButton title="Add staff member" onPress={addUser} loading={adding} />
      </Card>

      <Text style={styles.sectionTitle}>Current staff</Text>
      {loading ? <Text style={styles.muted}>Loading…</Text> : null}
      {!loading && staff.length === 0 ? <Text style={styles.muted}>No staff added yet.</Text> : null}

      {staff.map((person) => {
        const isSelf = person.id === user?.id;
        const isResetting = resetId === person.id;
        return (
          <Card key={person.id}>
            <View style={styles.personHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.personName}>{person.name}{isSelf ? " (you)" : ""}</Text>
                <Text style={styles.muted}>{person.email}</Text>
              </View>
              <Badge label={person.isActive ? ROLE_LABELS[person.role] : "Inactive"} tone={person.isActive ? "neutral" : "bad"} />
            </View>
            <Text style={styles.muted}>
              Last sign-in: {formatDateTime(person.lastLoginAt)}
              {person.mustChangePassword ? " · must change password" : ""}
            </Text>

            {!isSelf ? (
              <View style={styles.actions}>
                <PrimaryButton
                  title={person.isActive ? "Deactivate" : "Activate"}
                  variant={person.isActive ? "danger" : "outline"}
                  onPress={() => toggleActive(person)}
                  loading={busyId === person.id && !isResetting}
                />
                <PrimaryButton
                  title={isResetting ? "Cancel reset" : "Reset password"}
                  variant="outline"
                  onPress={() => {
                    setResetId(isResetting ? null : person.id);
                    setResetPassword("");
                  }}
                />
              </View>
            ) : null}

            {isResetting ? (
              <View style={{ gap: spacing.sm }}>
                <Field label="New temporary password" value={resetPassword} onChangeText={setResetPassword} secureTextEntry hint="At least 12 characters" />
                <PrimaryButton title="Save temporary password" onPress={() => submitReset(person)} loading={busyId === person.id} />
              </View>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      style={[styles.choice, active ? styles.choiceActive : null]}
    >
      <Text style={[styles.choiceText, active ? { color: colors.ivory } : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardTitle: { fontSize: 16, fontWeight: "900", color: colors.charcoal },
  sectionTitle: { fontSize: 16, fontWeight: "900", color: colors.charcoal, marginTop: spacing.sm },
  muted: { color: colors.muted, fontSize: 14 },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  choice: { flex: 1, minWidth: 110, borderWidth: 1, borderColor: colors.line, paddingVertical: 11, alignItems: "center", borderRadius: 10, backgroundColor: colors.white },
  choiceActive: { backgroundColor: colors.charcoal, borderColor: colors.charcoal },
  choiceText: { fontSize: 12, fontWeight: "700", color: colors.charcoal },
  personHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: spacing.sm },
  personName: { fontSize: 15, fontWeight: "800", color: colors.ink },
  actions: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
});
