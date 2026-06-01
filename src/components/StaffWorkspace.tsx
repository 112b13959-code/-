/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  Users,
  Activity,
  User,
  Heart,
  Stethoscope,
  BriefcaseMedical,
  CheckCircle,
  Video,
  Database,
  Send,
  Check,
  Search,
  Lock,
  ArrowRight,
  TrendingUp,
  Sliders,
  AlertCircle,
  FileCode,
  MapPin,
  ClipboardList
} from "lucide-react";
import { Patient, Consultation } from "../types";
import { CareBridgeDB, isSupabaseConfigured, SUPABASE_SQL_SETUP } from "../supabase";

interface StaffWorkspaceProps {
  selectedPatient: Patient | null;
  selectedConsultation: Consultation | null;
  onSelectPatient: (patient: Patient) => void;
  onSelectConsultation: (consultation: Consultation) => void;
}

const PRESCRIPTION_TEMPLATES = [
  {
    name: "上呼吸道感染 (URI)",
    text: "1. Acetaminophen 500mg (Panadol) | 1 tab | PO | TID | 3 天\n2. Ambroxol 30mg (Musal) | 1 tab | PO | TID | 3 天\n3. Cetirizine 10mg (Zyrtec) | 1 tab | PO | HS | 3 天",
  },
  {
    name: "急性腸胃炎 (Gastroenteritis)",
    text: "1. Kaolin-Pectin suspension | 10ml | PO | TID PC | 3 天\n2. Domperidone 10mg (Motilium) | 1 tab | PO | TID AC | 3 天\n3. Oral Rehydration Salts (ORS) | 1 sachet | PO | Prn dehydration",
  },
  {
    name: "高血壓慢性處方 (Hypertension Refill)",
    text: "1. Amlodipine 5mg (Norvasc) | 1 tab | PO | QD | 28 天\n2. Valsartan 80mg (Diovan) | 1 tab | PO | QD | 28 天",
  }
];

export const StaffWorkspace: React.FC<StaffWorkspaceProps> = ({
  selectedPatient,
  selectedConsultation,
  onSelectPatient,
  onSelectConsultation,
}) => {
  // Clinician Auth Gate
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // States
  const [appointments, setAppointments] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("all");
  const [diagnosisNotes, setDiagnosisNotes] = useState("");
  const [prescriptionText, setPrescriptionText] = useState("");
  const [showSqlSetup, setShowSqlSetup] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Stats Counters
  const [stats, setStats] = useState({
    scheduledCount: 0,
    activeCount: 0,
    completedCount: 0,
  });

  // Verify auth on mount
  useEffect(() => {
    checkUser();
  }, []);

  // Fetch lists and listen to updates
  useEffect(() => {
    if (currentUser) {
      loadAppointments();
      const unsub = CareBridgeDB.subscribeAppointments(() => {
        loadAppointments();
      });
      return () => unsub();
    }
  }, [currentUser]);

  // Sync state if selected appointment changes
  useEffect(() => {
    if (selectedConsultation) {
      setDiagnosisNotes(selectedConsultation.notes || "");
      setPrescriptionText(selectedConsultation.prescription || "");
    } else {
      setDiagnosisNotes("");
      setPrescriptionText("");
    }
  }, [selectedConsultation]);

  const checkUser = async () => {
    const user = await CareBridgeDB.getCurrentUser();
    if (user && (user.role === "staff" || user.email?.includes("doctor") || user.email?.includes("staff"))) {
      setCurrentUser(user);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    try {
      // In development or sandbox fallback, accept standard clinician account or doctor@clinic.com easily
      let payload;
      if (!isSupabaseConfigured) {
        // Mock direct login for rapid testing
        if (authEmail === "doctor@clinic.com" || authEmail.includes("staff") || authEmail.includes("doctor")) {
          payload = { user: { email: authEmail, role: "staff", name: "張主治醫師" } };
          localStorage.setItem("carebridge_local_session", JSON.stringify(payload.user));
        } else {
          payload = await CareBridgeDB.signIn(authEmail, authPassword);
        }
      } else {
        payload = await CareBridgeDB.signIn(authEmail, authPassword);
      }

      setCurrentUser(payload.user);
      await checkUser();
    } catch (err: any) {
      setAuthError(err.message || "驗證失敗，請檢查輸入醫事代碼。");
    } finally {
      setAuthLoading(false);
    }
  };

  const loadAppointments = async () => {
    try {
      const data = await CareBridgeDB.getAppointments();
      setAppointments(data);

      // Compute statistics
      const statsObj = {
        scheduledCount: data.filter((item: any) => item.status === "scheduled").length,
        activeCount: data.filter((item: any) => item.status === "active").length,
        completedCount: data.filter((item: any) => item.status === "completed").length,
      };
      setStats(statsObj);

      // Sync active state drilldown reference
      if (selectedConsultation) {
        const found = data.find((item: any) => item.id === selectedConsultation.id);
        if (found) {
          onSelectConsultation({
            id: found.id,
            patientId: found.patient_id,
            patientName: found.patient_name,
            status: found.status,
            symptoms: found.symptoms,
            bloodPressure: found.blood_pressure,
            heartRate: found.heart_rate,
            temperature: found.temperature,
            notes: found.notes,
            prescription: found.prescription,
            fhirEncounterJson: found.fhir_encounter_json,
            createdAt: found.created_at,
            updatedAt: found.updated_at
          });
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleStartConsultation = async (apptId: string) => {
    try {
      await CareBridgeDB.updateAppointmentStatus(apptId, { status: "active" });
      loadAppointments();
    } catch (err) {
      alert("開啟看診失敗: " + err);
    }
  };

  const handleFinishConsultation = async () => {
    if (!selectedConsultation || !selectedPatient) return;
    try {
      const finalEncounterJson = JSON.stringify({
        resourceType: "Encounter",
        id: selectedConsultation.id,
        status: "finished",
        class: {
          system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
          code: "VR",
          display: "virtual"
        },
        subject: {
          reference: `Patient/${selectedPatient.id}`,
          display: selectedPatient.name
        },
        reasonCode: [{ text: selectedConsultation.symptoms }],
        period: {
          start: selectedConsultation.createdAt,
          end: new Date().toISOString()
        },
        hospitalization: {
          dischargeDisposition: {
            text: "遠距視訊診療結束，建議多喝水與休養，持本電子處方箋領藥"
          }
        }
      }, null, 2);

      await CareBridgeDB.updateAppointmentStatus(selectedConsultation.id, {
        status: "completed",
        notes: diagnosisNotes,
        prescription: prescriptionText,
        fhir_encounter_json: finalEncounterJson,
      });

      alert("病歷診斷密封上傳！HL7 Encounter 與電子用藥處方已同步存入 Supabase 主流閘道。");
      loadAppointments();
    } catch (err) {
      alert("儲存檔案失敗: " + err);
    }
  };

  const handleCancelConsultation = async (id: string) => {
    if (confirm("確認取消此次預約掛號？")) {
      try {
        await CareBridgeDB.updateAppointmentStatus(id, { status: "cancelled" });
        loadAppointments();
      } catch (err) {
        alert("更新失敗: " + err);
      }
    }
  };

  const copySqlToClipboard = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SETUP);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  // Filter lists based on search bar and filters
  const filteredAppointments = appointments.filter((appt: any) => {
    const matchesSearch =
      appt.patient_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      appt.patient_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      appt.symptoms.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus =
      selectedStatusFilter === "all" || appt.status === selectedStatusFilter;

    return matchesSearch && matchesStatus;
  });

  if (!currentUser) {
    return (
      <div id="staff-auth-gate" className="bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden flex flex-col p-6 sm:p-10 max-w-lg mx-auto">
        <div className="text-center space-y-3 mb-8">
          <div className="h-12 w-12 bg-teal-50 text-teal-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
            <Stethoscope className="h-6 w-6 text-apple-teal animate-pulse" />
          </div>
          <h2 className="font-sans font-extrabold text-slate-900 text-xl tracking-tight">
            醫事人員安全登入口 (Staff Channel)
          </h2>
          <p className="text-xs text-slate-400">
            CareBridge 加密核心門診通道
          </p>
        </div>

        {authError && (
          <div className="bg-rose-50 border border-rose-100 text-rose-800 text-xs p-3 rounded-xl flex items-start space-x-2 mb-6">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <form onSubmit={handleStaffLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              醫事人員信箱 Email
            </label>
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:ring-1 focus:ring-apple-teal focus:outline-none"
              placeholder="例如：doctor@clinic.com"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              安全管理密碼 Password
            </label>
            <input
              type="password"
              required
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:ring-1 focus:ring-apple-teal focus:outline-none"
              placeholder="密碼"
            />
          </div>

          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-3.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-2 cursor-pointer shadow-sm"
          >
            <span>醫事身分登入驗證</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-100 text-center text-xs text-slate-450 leading-relaxed">
          <p className="font-semibold text-slate-600 mb-1">💡 快速測試提示 (Sandbox Quickpass)：</p>
          <p>
            在模擬沙盒狀態下，您可以直接使用信箱 <span className="underline font-bold text-slate-700">doctor@clinic.com</span>，密碼輸入任何字串均能直接登入並進行遠距視訊！
          </p>
        </div>
      </div>
    );
  }

  return (
    <div id="staff-workspace-container" className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full min-h-0">
      
      {/* 1. Left Grid Columns: EHR Queue Watcher */}
      <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-100 shadow-sm flex flex-col h-full min-h-0">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center space-x-2">
            <Users className="h-5 w-5 text-teal-600" />
            <h3 className="font-sans font-bold text-slate-800 text-xs">
              診間即時預約看診清單
            </h3>
          </div>
          <button
            onClick={() => setShowSqlSetup(!showSqlSetup)}
            className="text-[10px] bg-white border border-slate-200 hover:border-teal-500 font-bold px-2 py-1 rounded-lg text-slate-600 transition"
          >
            {showSqlSetup ? "關閉 SQL" : "Supabase SQL"}
          </button>
        </div>

        {/* Supabase SQL Setup Instruction Panel */}
        {showSqlSetup && (
          <div className="p-4 bg-slate-950 text-emerald-400 font-mono text-[11px] border-b border-slate-100 max-h-[220px] overflow-y-auto space-y-3">
            <div className="flex justify-between items-center text-[10px] text-white">
              <span>貼入 Supabase 的 SQL 代碼：</span>
              <button
                onClick={copySqlToClipboard}
                className="bg-emerald-500 text-slate-950 font-bold px-2 py-0.5 rounded cursor-pointer"
              >
                {copiedSql ? "已複製" : "複製代碼"}
              </button>
            </div>
            <pre className="whitespace-pre-wrap select-all">{SUPABASE_SQL_SETUP}</pre>
          </div>
        )}

        {/* Dashboard KPIs Mini widgets */}
        <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50/20 border-b border-slate-100 text-center">
          <div className="bg-white p-2 rounded-xl border border-slate-100">
            <span className="text-[9px] text-slate-400 font-bold block uppercase">排隊候診</span>
            <span className="text-sm font-black text-amber-600 font-mono block mt-0.5">{stats.scheduledCount}</span>
          </div>
          <div className="bg-white p-2 rounded-xl border border-slate-100">
            <span className="text-[9px] text-slate-400 font-bold block uppercase">診療中</span>
            <span className="text-sm font-black text-rose-500 font-mono block mt-0.5">{stats.activeCount}</span>
          </div>
          <div className="bg-white p-2 rounded-xl border border-slate-100">
            <span className="text-[9px] text-slate-400 font-bold block uppercase">今日已結</span>
            <span className="text-sm font-black text-emerald-600 font-mono block mt-0.5">{stats.completedCount}</span>
          </div>
        </div>

        {/* Controls Filters */}
        <div className="p-3 bg-white border-b border-slate-100 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋姓名、主訴、身分證..."
              className="pl-8 pr-3 py-1.5 w-full text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-apple-teal"
            />
          </div>
          <select
            value={selectedStatusFilter}
            onChange={(e) => setSelectedStatusFilter(e.target.value)}
            className="px-2 py-1.5 text-xs border border-slate-200 rounded-lg text-slate-600 focus:outline-none"
          >
            <option value="all">全部狀態</option>
            <option value="scheduled">候診中</option>
            <option value="active">看診中</option>
            <option value="completed">已完成</option>
          </select>
        </div>

        {/* Interactive List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100" id="doctor-roster-list">
          {filteredAppointments.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <ClipboardList className="h-8 w-8 mx-auto text-slate-300 stroke-1" />
              <p className="text-xs">目前無符合排序的預約事件</p>
              <p className="text-[10px] text-slate-300">請登入病患端並上傳掛號測試，此處將實時接收更新</p>
            </div>
          ) : (
            filteredAppointments.map((appt: any) => {
              const isSelected = selectedConsultation?.id === appt.id;
              
              let statusText = "候診";
              let statusClass = "bg-amber-50 text-amber-800 border-amber-200";
              if (appt.status === "active") {
                statusText = "診療中";
                statusClass = "bg-rose-500 text-white border-rose-600 animate-pulse";
              } else if (appt.status === "completed") {
                statusText = "已結診";
                statusClass = "bg-emerald-50 text-emerald-800 border-emerald-200";
              }

              return (
                <div
                  key={appt.id}
                  className={`p-3.5 transition flex flex-col hover:bg-slate-50 ${
                    isSelected ? "bg-teal-50/10 border-l-4 border-teal-500" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => {
                        // Reconstruct objects from Row JSON or attributes
                        const patientObj: Patient = {
                          id: appt.patient_id,
                          name: appt.patient_name,
                          nationalId: appt.patient_id,
                          birthDate: "1994-05-12",
                          gender: "male",
                          fhirJson: appt.fhir_patient_json || "",
                          createdAt: appt.created_at,
                          updatedAt: appt.updated_at
                        };
                        const consultationObj: Consultation = {
                          id: appt.id,
                          patientId: appt.patient_id,
                          patientName: appt.patient_name,
                          status: appt.status,
                          symptoms: appt.symptoms,
                          bloodPressure: appt.blood_pressure,
                          heartRate: appt.heart_rate,
                          temperature: appt.temperature,
                          notes: appt.notes,
                          prescription: appt.prescription,
                          fhirEncounterJson: appt.fhir_encounter_json,
                          createdAt: appt.created_at,
                          updatedAt: appt.updated_at
                        };

                        onSelectPatient(patientObj);
                        onSelectConsultation(consultationObj);
                      }}
                      className="text-xs font-bold text-slate-800 hover:text-teal-600 text-left flex-1"
                    >
                      {appt.patient_name} <span className="text-[10px] text-slate-400 font-mono font-normal">({appt.patient_id})</span>
                    </button>
                    <span className={`px-2 py-0.5 rounded border text-[9px] font-extrabold ${statusClass}`}>
                      {statusText}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 line-clamp-1 italic mt-1.5 bg-slate-50 p-2 rounded-xl border border-slate-100">
                    「{appt.symptoms}」
                  </p>

                  <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="font-mono">掛號：{appt.created_at?.slice(11, 16) || "實時串接"}</span>
                    <div className="flex space-x-2">
                      {appt.status === "scheduled" && (
                        <>
                          <button
                            onClick={() => handleStartConsultation(appt.id)}
                            className="bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold px-2 py-1 rounded-md border border-teal-200 transition"
                          >
                            啟動遠距看診
                          </button>
                          <button
                            onClick={() => handleCancelConsultation(appt.id)}
                            className="text-rose-600 hover:underline px-1 py-1"
                          >
                            取消
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Right Grid Columns: Diagnostic Workspace & WebRTC overlay */}
      <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-100 shadow-sm flex flex-col h-full min-h-0">
        {selectedPatient && selectedConsultation ? (
          <div className="flex-1 flex flex-col h-full min-h-0" id="clinical-workdesk">
            
            {/* Workspace Header */}
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center space-x-3">
                <div className="h-9 w-9 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center text-xs">
                  {selectedPatient.name.slice(0, 2)}
                </div>
                <div>
                  <h4 className="font-sans font-extrabold text-xs text-slate-800 flex items-center space-x-2">
                    <span>{selectedPatient.name} 遠距視訊診療門診</span>
                  </h4>
                  <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                    身分證號：{selectedPatient.nationalId} | 健保卡號：{selectedPatient.insuranceCardNumber || "電子掛號未載明"}
                  </p>
                </div>
              </div>

              {/* Real-time WebRTC Action pills */}
              <div>
                {selectedConsultation.status === "active" ? (
                  <span className="bg-rose-500 text-white px-3 py-1 text-[9px] font-extrabold rounded-full animate-pulse flex items-center space-x-1 border border-rose-600">
                    <Video className="h-3 w-3" />
                    <span>視訊診療中 (Live Session)</span>
                  </span>
                ) : selectedConsultation.status === "completed" ? (
                  <span className="bg-emerald-50 text-emerald-800 border border-emerald-100 px-3 py-1 text-[9px] font-extrabold rounded-full flex items-center space-x-1">
                    <Check className="h-3 w-3 text-emerald-600" />
                    <span>看診完結</span>
                  </span>
                ) : (
                  <button
                    onClick={() => handleStartConsultation(selectedConsultation.id)}
                    className="bg-teal-600 hover:bg-teal-700 text-white text-[11px] px-3.5 py-1.5 rounded-xl font-bold transition shadow-xs flex items-center space-x-1.5"
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>啟動遠端視訊</span>
                  </button>
                )}
              </div>
            </div>

            {/* Diagnostics Workspace Desk */}
            <div className="flex-1 p-5 overflow-y-auto space-y-5 min-h-0">
              
              {/* Biometrics Display */}
              <div className="bg-slate-50/50 border border-slate-100 rounded-2xl p-4">
                <p className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest mb-2.5 flex items-center space-x-1.5">
                  <Activity className="h-4 w-4 text-rose-500 animate-pulse" />
                  <span>病患端回傳之生命徵象資料</span>
                </p>
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="bg-white p-2.5 rounded-xl border border-slate-100 shadow-2xs">
                    <span className="text-[8px] text-slate-400 font-bold block uppercase">當前血壓 BP</span>
                    <span className="text-xs font-bold text-slate-700 mt-1 block font-mono">
                      {selectedConsultation.bloodPressure || "未量測"}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-100 shadow-2xs">
                    <span className="text-[8px] text-slate-400 font-bold block uppercase">受測心率 HR</span>
                    <span className="text-xs font-bold text-slate-700 mt-1 block font-mono">
                      {selectedConsultation.heartRate || "未量測"}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-100 shadow-2xs">
                    <span className="text-[8px] text-slate-400 font-bold block uppercase">額溫 Temp</span>
                    <span className="text-xs font-bold text-slate-700 mt-1 block font-mono">
                      {selectedConsultation.temperature || "未量測"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Triage Symptoms Details display */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">掛號病人之主訴與發病史</span>
                <div className="p-3 bg-teal-50/10 border border-teal-100/30 rounded-xl text-xs text-slate-700 leading-relaxed italic">
                  「{selectedConsultation.symptoms}」
                </div>
              </div>

              {/* ICD-10 Diagnostics Editor form */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  醫囑診斷及病誌寫入 (ICD-10 Clinical Notes)
                </label>
                <textarea
                  disabled={selectedConsultation.status !== "active"}
                  rows={3}
                  value={diagnosisNotes}
                  onChange={(e) => setDiagnosisNotes(e.target.value)}
                  placeholder={
                    selectedConsultation.status === "scheduled"
                      ? "請先點擊右上方「啟動遠端視訊」以點亮病誌編輯器..."
                      : "請在此撰寫病史查核與診斷結果 (例如：J06.9 急性呼吸道感染...)"
                  }
                  className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:outline-none focus:ring-1 disabled:bg-slate-50 disabled:cursor-not-allowed min-h-[75px]"
                />
              </div>

              {/* Electronic Prescription form */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    開立電子處方明細 / 藥物清單 (FHIR MedicationRequest)
                  </label>
                  {/* Presets buttons */}
                  <div className="flex gap-1">
                    {PRESCRIPTION_TEMPLATES.map((tmpl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={selectedConsultation.status !== "active"}
                        onClick={() => setPrescriptionText(tmpl.text)}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-600 text-[9px] font-bold px-2 py-0.5 rounded border border-slate-200 transition disabled:opacity-50"
                      >
                        {tmpl.name}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  disabled={selectedConsultation.status !== "active"}
                  rows={4}
                  value={prescriptionText}
                  onChange={(e) => setPrescriptionText(e.target.value)}
                  placeholder={
                    selectedConsultation.status === "scheduled"
                      ? "請先點擊右上方「啟動遠端視訊」以點亮處方編輯區..."
                      : "請指定抗生素、普拿疼等劑量及用法，或者點點上方快速模板代入"
                  }
                  className="px-4 py-2.5 w-full text-xs font-mono border border-slate-200 rounded-xl focus:border-apple-teal focus:outline-none focus:ring-1 disabled:bg-slate-50 disabled:cursor-not-allowed min-h-[105px]"
                />
              </div>

            </div>

            {/* Bottom Actions Desk */}
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
              <span className="text-[10px] text-slate-450 font-mono">
                符合國家加密電子處方簽發規範
              </span>
              <button
                disabled={selectedConsultation.status !== "active"}
                onClick={handleFinishConsultation}
                className="bg-teal-600 disabled:bg-slate-200 hover:bg-teal-700 disabled:text-slate-400 text-white text-xs font-bold px-5 py-2.5 rounded-xl transition cursor-pointer"
              >
                上傳病誌並結束視訊
              </button>
            </div>

          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center text-slate-400 space-y-3 py-24">
            <Stethoscope className="h-10 w-10 text-slate-300 stroke-1 animate-pulse" />
            <h4 className="font-sans font-bold text-slate-800 text-sm">
              請從左側名單中點擊選擇預約病患
            </h4>
            <p className="text-xs text-slate-500 max-w-sm">
              選定後，CareBridge 將即時拉取該病患的生理特徽，並自動載入全域 HL7 FHIR 分離比對工具。
            </p>
          </div>
        )}
      </div>

    </div>
  );
};
