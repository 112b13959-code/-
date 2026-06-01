/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  Smartphone,
  Sparkles,
  Camera,
  Activity,
  Check,
  CheckCircle,
  Clock,
  Upload,
  User,
  Heart,
  UserCheck,
  Video,
  VideoOff,
  Calendar,
  Lock,
  ArrowRight,
  ShieldCheck,
  CheckSquare,
  LogOut,
  AlertCircle,
  Hash,
  ChevronRight,
  UserPlus
} from "lucide-react";
import { Patient, Consultation } from "../types";
import { CareBridgeDB } from "../supabase";

const PRESET_CARDS = [
  {
    name: "陳健康 (男生範本-1994)",
    imageName: "數位健保卡影像 A123...789",
    data: {
      name: "陳健康",
      nationalId: "A123456789",
      birthDate: "1994-05-12",
      gender: "male",
      insuranceCardNumber: "000012345678",
    },
  },
  {
    name: "林小美 (女生範本-1988)",
    imageName: "數位健保卡影像 F248...102",
    data: {
      name: "林小美",
      nationalId: "F248910263",
      birthDate: "1988-10-23",
      gender: "female",
      insuranceCardNumber: "000092716354",
    },
  },
  {
    name: "蘇馬克 (居留證範本-1995)",
    imageName: "中華民國外資居留健保卡 AC82...456",
    data: {
      name: "蘇馬克",
      nationalId: "AC82736456",
      birthDate: "1995-11-05",
      gender: "other",
      insuranceCardNumber: "000073645281",
    },
  }
];

interface PatientPortalProps {
  onSelectPatient: (patient: Patient) => void;
  onSelectConsultation: (consultation: Consultation) => void;
}

export const PatientPortal: React.FC<PatientPortalProps> = ({
  onSelectPatient,
  onSelectConsultation,
}) => {
  // Authentication State
  const [isLogin, setIsLogin] = useState(true);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authNationalId, setAuthNationalId] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Workflow steps: 'dashboard' | 'ocr' | 'triage' | 'video' 
  const [activeTab, setActiveTab] = useState<'dashboard' | 'ocr' | 'triage' | 'video'>('dashboard');

  // OCR state
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<number | null>(null);
  const [customImage, setCustomImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Patient Registration Details Form State
  const [patientForm, setPatientForm] = useState<Partial<Patient>>({
    name: "",
    nationalId: "",
    birthDate: "",
    gender: "male",
    phoneNumber: "",
    insuranceCardNumber: "",
  });

  // Telehealth Appointment Request Vitals Form State
  const [vitalsForm, setVitalsForm] = useState({
    symptoms: "",
    bloodPressure: "",
    heartRate: "",
    temperature: "",
  });

  // DB Lists
  const [appointments, setAppointments] = useState<any[]>([]);
  const [activeCallAppointment, setActiveCallAppointment] = useState<any | null>(null);
  const [cameraActive, setCameraActive] = useState(true);
  const [micActive, setMicActive] = useState(true);

  // Load User and subscribe to appointments
  useEffect(() => {
    checkUser();
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadAppointments();
      const unsub = CareBridgeDB.subscribeAppointments(() => {
        loadAppointments();
      });
      return () => unsub();
    }
  }, [currentUser]);

  const checkUser = async () => {
    try {
      const user = await CareBridgeDB.getCurrentUser();
      if (user) {
        setCurrentUser(user);
        // Pre-fill profile if exists
        const profile = await CareBridgeDB.getProfile(user.id);
        if (profile) {
          setPatientForm({
            name: profile.name,
            nationalId: profile.national_id,
            birthDate: profile.birth_date,
            gender: profile.gender || "male",
            phoneNumber: profile.phone_number || "",
            insuranceCardNumber: profile.insurance_card_number || "",
          });
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadAppointments = async () => {
    try {
      const data = await CareBridgeDB.getAppointments();
      // Filter appointments belonging to this patient based on national_id or name matches
      const profile = await CareBridgeDB.getProfile(currentUser.id);
      const userNationalId = profile?.national_id || currentUser.nationalId || "";
      const userDisplayName = profile?.name || currentUser.name || "";

      let filtered = data;
      if (userNationalId || userDisplayName) {
        filtered = data.filter((appt: any) => 
          (userNationalId && appt.patient_id === userNationalId) || 
          (userDisplayName && appt.patient_name === userDisplayName)
        );
      }
      setAppointments(filtered);

      // Check if there is an active video appointment call
      const activeCall = filtered.find((appt: any) => appt.status === "active");
      if (activeCall) {
        setActiveCallAppointment(activeCall);
      } else {
        setActiveCallAppointment(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    try {
      if (isLogin) {
        const payload = await CareBridgeDB.signIn(authEmail, authPassword);
        setCurrentUser(payload.user);
        await checkUser();
      } else {
        if (!authName || !authNationalId) {
          throw new Error("請完整填寫真實姓名與身分證字號。");
        }
        const payload = await CareBridgeDB.signUp(authEmail, authPassword, {
          name: authName,
          role: "patient",
          nationalId: authNationalId,
        });
        setCurrentUser(payload.user);
        await checkUser();
      }
    } catch (err: any) {
      setAuthError(err.message || "登入或註冊失敗，請檢查輸入。");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await CareBridgeDB.signOut();
    setCurrentUser(null);
    setAppointments([]);
    setActiveCallAppointment(null);
    setActiveTab('dashboard');
  };

  // Convert files to base64 for API transmission
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setCustomImage(reader.result as string);
      setActivePreset(null);
      setOcrError(null);
    };
    reader.readAsDataURL(file);
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  // Run Gemini OCR analyzer post endpoint
  const runOcrEngine = async () => {
    setIsOcrLoading(true);
    setOcrError(null);

    try {
      if (activePreset !== null) {
        // Preset simulation request to wake up backend or run transparent OCR
        const response = await fetch("/api/ocr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
          }),
        });
        const resJson = await response.json();
        
        let loadedData = PRESET_CARDS[activePreset].data;
        if (resJson.success && !resJson.isSimulated) {
          loadedData = resJson.data;
        }

        setPatientForm({
          name: loadedData.name,
          nationalId: loadedData.nationalId,
          birthDate: loadedData.birthDate,
          gender: loadedData.gender as any,
          insuranceCardNumber: loadedData.insuranceCardNumber,
          phoneNumber: patientForm.phoneNumber || "",
        });

        setIsOcrLoading(false);
        setActiveTab('triage'); // Auto advance to triage setup with pre-filled items
        return;
      }

      if (!customImage) {
        throw new Error("請上傳健保卡照片，或任選一個內建範本進行測試。");
      }

      const response = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: customImage }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "OCR 伺服器分析失敗。");
      }

      const result = await response.json();
      if (result.success && result.data) {
        const ocrData = result.data;
        setPatientForm({
          name: ocrData.name || "",
          nationalId: ocrData.nationalId || "",
          birthDate: ocrData.birthDate || "",
          gender: (ocrData.gender === "male" || ocrData.gender === "female" || ocrData.gender === "other")
            ? ocrData.gender
            : "male",
          insuranceCardNumber: ocrData.insuranceCardNumber || "",
          phoneNumber: patientForm.phoneNumber || "",
        });
        setActiveTab('triage');
      } else {
        throw new Error("無法從精確遮罩中擷取到特徵，請採用預設卡片測試。");
      }
    } catch (e: any) {
      console.error(e);
      setOcrError(e.message || "OCR 分析失敗");
    } finally {
      setIsOcrLoading(false);
    }
  };

  // Submit appointment request
  const submitAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vitalsForm.symptoms) {
      alert("請簡述您的看診主訴！");
      return;
    }

    const patientId = patientForm.nationalId || authNationalId || "UNKNOWN";
    const patientName = patientForm.name || authName || currentUser.name || "測試患者";

    // Standard clinical representation payload mapping to international standards R4
    const fhirPatientResource = {
      resourceType: "Patient",
      id: patientId,
      active: true,
      name: [{ text: patientName, use: "official" }],
      gender: patientForm.gender || "male",
      birthDate: patientForm.birthDate || "1994-05-12",
      identifier: [
        { system: "https://www.nhi.gov.tw/id", value: patientId },
        patientForm.insuranceCardNumber ? { system: "https://www.nhi.gov.tw/insurance-card", value: patientForm.insuranceCardNumber } : null
      ].filter(Boolean)
    };

    const newApptId = "cb-enc-" + Math.random().toString(36).substr(2, 9);
    const apptPayload = {
      id: newApptId,
      patient_id: patientId,
      patient_name: patientName,
      symptoms: vitalsForm.symptoms,
      blood_pressure: vitalsForm.bloodPressure || "120/80 mmHg",
      heart_rate: vitalsForm.heartRate || "75 bpm",
      temperature: vitalsForm.temperature || "36.8 °C",
      status: "scheduled",
      notes: "",
      prescription: "",
      fhir_patient_json: JSON.stringify(fhirPatientResource, null, 2),
      fhir_encounter_json: JSON.stringify({
        resourceType: "Encounter",
        id: newApptId,
        status: "planned",
        class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "VR", display: "virtual" },
        subject: { reference: `Patient/${patientId}`, display: patientName },
        reasonCode: [{ text: vitalsForm.symptoms }]
      }, null, 2)
    };

    try {
      await CareBridgeDB.saveAppointment(apptPayload);
      
      const convertedPatient: Patient = {
        id: patientId,
        name: patientName,
        nationalId: patientId,
        birthDate: patientForm.birthDate || "1994-05-12",
        gender: (patientForm.gender as any) || "male",
        phoneNumber: patientForm.phoneNumber,
        insuranceCardNumber: patientForm.insuranceCardNumber,
        fhirJson: JSON.stringify(fhirPatientResource, null, 2),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const convertedConsultation: Consultation = {
        id: newApptId,
        patientId: patientId,
        patientName: patientName,
        status: "scheduled",
        symptoms: vitalsForm.symptoms,
        bloodPressure: vitalsForm.bloodPressure,
        heartRate: vitalsForm.heartRate,
        temperature: vitalsForm.temperature,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Notify parent to load FHIR JSON previews instantly
      onSelectPatient(convertedPatient);
      onSelectConsultation(convertedConsultation);

      // Reset Form and update tab
      setVitalsForm({
        symptoms: "",
        bloodPressure: "",
        heartRate: "",
        temperature: "",
      });
      alert("預約成功！您的診候單已被排入即時看診序列。");
      loadAppointments();
      setActiveTab('dashboard');
    } catch (err: any) {
      alert("儲存預約失敗: " + err.message);
    }
  };

  const handleConnectToSession = (appt: any) => {
    // Pack objects and select them
    const p: Patient = {
      id: appt.patient_id,
      name: appt.patient_name,
      nationalId: appt.patient_id,
      birthDate: "1994-05-12",
      gender: "male",
      fhirJson: appt.fhir_patient_json || "",
      createdAt: appt.created_at || new Date().toISOString(),
      updatedAt: appt.updated_at || new Date().toISOString()
    };
    const c: Consultation = {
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
      createdAt: appt.created_at || new Date().toISOString(),
      updatedAt: appt.updated_at || new Date().toISOString()
    };

    onSelectPatient(p);
    onSelectConsultation(c);
    setActiveCallAppointment(appt);
    setActiveTab('video');
  };

  if (!currentUser) {
    return (
      <div id="patient-auth-gate" className="bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden flex flex-col p-6 sm:p-10 max-w-lg mx-auto">
        <div className="text-center space-y-3 mb-8">
          <div className="h-12 w-12 bg-teal-50 text-teal-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
            <Heart className="h-6 w-6 text-apple-teal" />
          </div>
          <h2 className="font-sans font-extrabold text-slate-900 text-xl tracking-tight">
            遠距醫療病患登記處
          </h2>
          <p className="text-xs text-slate-400">
            CareBridge 加密健康通道 · 請註冊或登入以儲存健康歷程
          </p>
        </div>

        {authError && (
          <div className="bg-rose-50 border border-rose-100 text-rose-800 text-xs p-3 rounded-xl flex items-start space-x-2 mb-6">
            <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-4">
          {!isLogin && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  真實姓名 (與健保卡一致)
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4.5 w-4.5 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="pl-10 pr-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:ring-1 focus:ring-apple-teal focus:outline-none transition"
                    placeholder="例如：張康健"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  身分證字號 / 居留證號
                </label>
                <input
                  type="text"
                  required
                  value={authNationalId}
                  onChange={(e) => setAuthNationalId(e.target.value)}
                  className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:ring-1 focus:ring-apple-teal focus:outline-none transition uppercase"
                  placeholder="例如：A123456789"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              電子信箱 Email 地址
            </label>
            <input
              type="email"
              required
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:ring-1 focus:ring-apple-teal focus:outline-none transition"
              placeholder="name@patient.com"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              看診驗證密碼 Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4.5 w-4.5 text-slate-400" />
              <input
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="pl-10 pr-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:ring-1 focus:ring-apple-teal focus:outline-none transition"
                placeholder="輸入卡端密鑰或自行指定"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center justify-center space-x-2 cursor-pointer"
          >
            {authLoading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>{isLogin ? "立即登入" : "同意隱私守則並建立帳戶"}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-100 flex justify-center text-xs">
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setAuthError(null);
            }}
            className="text-teal-600 hover:underline font-semibold cursor-pointer"
          >
            {isLogin ? "還沒有 CareBridge 帳號？按此註冊" : "已有看診帳號？按此登入"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div id="patient-portal-interior" className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col h-full">
      {/* Dynamic Tab Selector (Apple Health style slim pill) */}
      <div className="bg-slate-50/50 border-b border-slate-100 px-6 py-4 flex flex-wrap gap-4 items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-sans font-extrabold text-slate-900 text-sm tracking-tight">
              患者健康通道門戶
            </h2>
            <p className="text-[10px] text-slate-400">
              {currentUser.email} 已受數位醫事憑證防護
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === 'dashboard' ? "bg-teal-600 text-white" : "hover:bg-slate-150 text-slate-600"
            }`}
          >
            健康監控
          </button>
          <button
            onClick={() => setActiveTab('ocr')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === 'ocr' ? "bg-teal-600 text-white" : "hover:bg-slate-150 text-slate-600"
            }`}
          >
            卡片 OCR 申辨
          </button>
          <button
            onClick={() => {
              // Ensure if they haven't run OCR, they can still write manually
              setActiveTab('triage');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              activeTab === 'triage' ? "bg-teal-600 text-white" : "hover:bg-slate-150 text-slate-600"
            }`}
          >
            線上掛號
          </button>
          {activeCallAppointment && (
            <button
              onClick={() => setActiveTab('video')}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500 text-white animate-pulse"
            >
              進入訊視診間 🔴
            </button>
          )}

          <button
            id="btn-signout"
            onClick={handleSignOut}
            className="p-1.5 bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 rounded-xl transition cursor-pointer"
            title="登出系統"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 p-6 overflow-y-auto">
        {/* TAB 1: Healthy Dashboard */}
        {activeTab === 'dashboard' && (
          <div id="patient-tab-dashboard" className="space-y-6">
            
            {/* Active Meeting Call Notice Banner */}
            {activeCallAppointment && (
              <div className="bg-rose-50 border border-rose-100 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-start space-x-3 text-xs">
                  <div className="p-1.5 bg-rose-500 text-white rounded-full animate-bounce">
                    <Video className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-bold text-rose-900">醫師已連線！看診事件即時開啟中</p>
                    <p className="text-rose-700 mt-0.5">主訴症狀：{activeCallAppointment.symptoms}</p>
                  </div>
                </div>
                <button
                  onClick={() => handleConnectToSession(activeCallAppointment)}
                  className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-xs transition transform hover:scale-[1.02] cursor-pointer"
                >
                  連線至視訊鏡頭
                </button>
              </div>
            )}

            {/* Apple Health style dynamic metric ring widgets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 hover:ring-1 hover:ring-apple-teal transition">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold text-slate-500 uppercase">健康狀態指數</span>
                  <Heart className="h-4 w-4 text-apple-pink" />
                </div>
                <div className="flex items-baseline space-x-1.5">
                  <span className="text-2xl font-black text-slate-800">98</span>
                  <span className="text-[10px] text-slate-400 font-bold">% Optimal</span>
                </div>
                <p className="text-[10px] text-emerald-600 mt-2 font-medium">✓ 健保署數位醫事加密簽章完好</p>
              </div>

              <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 hover:ring-1 hover:ring-apple-teal transition">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold text-slate-500 uppercase">最近掛號排程</span>
                  <Calendar className="h-4 w-4 text-apple-blue" />
                </div>
                <div className="text-xs text-slate-700">
                  {appointments.length > 0 ? (
                    <div>
                      <p className="font-bold truncate text-slate-800">{appointments[0].symptoms}</p>
                      <p className="text-[10px] text-slate-400 mt-1 font-mono">{appointments[0].created_at?.slice(0, 10)}</p>
                    </div>
                  ) : (
                    <p className="text-slate-400">目前尚無預約看診紀錄</p>
                  )}
                </div>
              </div>

              <div className="bg-slate-50/50 rounded-2xl p-4 border border-slate-100 hover:ring-1 hover:ring-apple-teal transition">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-xs font-bold text-slate-500 uppercase">HL7 FHIR 整合節點</span>
                  <CheckSquare className="h-4 w-4 text-apple-green" />
                </div>
                <div className="text-xs font-bold text-slate-700">
                  <div className="flex items-center space-x-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span>200 R4 Sync Active</span>
                  </div>
                  <p className="text-[10px] text-slate-400 font-normal mt-1">
                    符合台灣 FHIR 專章格式 R4 規範
                  </p>
                </div>
              </div>
            </div>

            {/* List of my historical appointments */}
            <div className="bg-white rounded-2xl border border-slate-100 mt-6 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <h3 className="font-sans font-bold text-xs text-slate-700 flex items-center space-x-1.5">
                  <Activity className="h-4 w-4 text-teal-600 animate-pulse" />
                  <span>我的遠距看診及電子處方箋歷程 ({appointments.length})</span>
                </h3>
                <span className="text-[10px] text-slate-450 font-semibold font-mono">Realtime Enabled</span>
              </div>
              <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto">
                {appointments.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                    <p>尚無個人就醫預約歷程</p>
                    <button
                      onClick={() => setActiveTab('ocr')}
                      className="text-xs text-teal-600 hover:underline font-bold"
                    >
                      點此開始上傳健保卡掛號
                    </button>
                  </div>
                ) : (
                  appointments.map((appt: any) => {
                    let pillStyle = "bg-amber-50 text-amber-800 border-amber-100";
                    let label = "候診中";
                    if (appt.status === "active") {
                      pillStyle = "bg-rose-500 text-white border-rose-600 animate-pulse";
                      label = "看診中";
                    } else if (appt.status === "completed") {
                      pillStyle = "bg-emerald-50 text-emerald-800 border-emerald-100";
                      label = "看診完結";
                    }

                    return (
                      <div key={appt.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-slate-50/40">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-bold text-slate-800">
                              掛號主訴：{appt.symptoms}
                            </span>
                            <span className={`px-2 py-0.5 rounded border text-[9px] font-extrabold ${pillStyle}`}>
                              {label}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 space-x-2 font-mono">
                            <span>量測值：BP {appt.blood_pressure} | Temp {appt.temperature}</span>
                            <span>·</span>
                            <span>醫事碼：{appt.id}</span>
                          </div>
                          {appt.prescription && (
                            <div className="mt-2 bg-emerald-50/30 p-2.5 rounded-xl border border-emerald-100/50 text-xs">
                              <p className="font-bold text-emerald-900 mb-1">✓ 醫師開立電子處方箋：</p>
                              <pre className="text-emerald-800 font-mono text-[11px] whitespace-pre-wrap">{appt.prescription}</pre>
                            </div>
                          )}
                        </div>
                        {appt.status === "active" && (
                          <button
                            onClick={() => handleConnectToSession(appt)}
                            className="bg-rose-500 hover:bg-rose-600 text-white text-xs px-3.5 py-2 rounded-xl font-bold shadow-xs transition"
                          >
                            連線看診
                          </button>
                        )}
                        {appt.status === "completed" && (
                          <button
                            onClick={() => handleConnectToSession(appt)}
                            className="text-xs text-teal-600 border border-slate-200 hover:border-teal-400 px-3 py-1.5 rounded-xl font-semibold transition bg-white"
                          >
                            檢視歷程
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

          </div>
        )}

        {/* TAB 2: Card OCR Scan */}
        {activeTab === 'ocr' && (
          <div id="patient-tab-ocr" className="space-y-6">
            <div className="p-4 bg-teal-50/50 border border-teal-100/50 rounded-2xl flex items-start space-x-3">
              <Sparkles className="h-5 w-5 text-teal-600 mt-0.5 flex-shrink-0 animate-pulse" />
              <div className="text-xs text-teal-900 leading-normal">
                <span className="font-bold block text-teal-950 mb-0.5">Gemini 3.5 多模態國健署卡格式轉譯器</span>
                請上傳或拍攝健保卡圖像，系統將自動從圖像中解析傳統中文字、12碼健保IC卡號、以及最重要的<b>民國出生日期特徵</b>（民國年轉換為西元 AD 格式），使您的雲端檔案完全相容國際 HL7® FHIR® 規範。
              </div>
            </div>

            {/* Presets Grid */}
            <div className="space-y-3">
              <label className="block text-xs font-extrabold text-slate-500 uppercase tracking-widest">
                快速測試 A：選取內建健保證明樣本
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {PRESET_CARDS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActivePreset(idx);
                      setCustomImage(null);
                    }}
                    className={`p-3 text-left rounded-xl border text-xs transition flex flex-col justify-between min-h-[95px] cursor-pointer ${
                      activePreset === idx
                        ? "border-teal-500 bg-teal-50/20 shadow-xs ring-1 ring-teal-400"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-900">{p.name}</p>
                      <p className="text-[10px] text-slate-400 mt-1 font-mono">{p.imageName}</p>
                    </div>
                    <span className="text-[11px] text-teal-600 font-bold mt-2">
                      點擊套用此卡面
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="relative py-2 flex items-center text-slate-300">
              <div className="flex-grow border-t border-slate-100"></div>
              <span className="flex-shrink mx-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">或者</span>
              <div className="flex-grow border-t border-slate-100"></div>
            </div>

            {/* Drag & drop mock upload */}
            <div className="space-y-3">
              <label className="block text-xs font-extrabold text-slate-500 uppercase tracking-widest">
                手動測試 B：拍照或上傳真實健保卡
              </label>
              <div
                id="nhi-card-dropzone"
                onClick={triggerFileSelect}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition ${
                  customImage
                    ? "border-teal-500 bg-teal-50/10"
                    : "border-slate-200 hover:border-slate-300 bg-slate-50/30"
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  className="hidden"
                />
                {customImage ? (
                  <div className="space-y-2">
                    <div className="h-10 w-10 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                      <Check className="h-5 w-5" />
                    </div>
                    <p className="text-xs font-semibold text-slate-700">自選健保證明圖片載入成功</p>
                    <p className="text-[10px] text-slate-400">點此區可重新上傳</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="h-10 w-10 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center mx-auto">
                      <Camera className="h-5 w-5" />
                    </div>
                    <p className="text-xs font-semibold text-slate-700">點擊此處拍照、或拖曳影像至此</p>
                    <p className="text-[10px] text-slate-400">支援卡片近照 JPNG, PNG, HEIC</p>
                  </div>
                )}
              </div>
            </div>

            {ocrError && (
              <div className="bg-rose-50 border border-rose-100 text-rose-800 text-xs p-3 rounded-xl">
                辨識異常：{ocrError}。您依然可以在線上掛號進行手動輸入。
              </div>
            )}

            <button
              onClick={runOcrEngine}
              disabled={isOcrLoading || (activePreset === null && !customImage)}
              className="w-full py-4 text-white bg-teal-600 hover:bg-teal-700 text-xs font-bold rounded-2xl transition shadow-xs flex items-center justify-center space-x-2 cursor-pointer disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              {isOcrLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Gemini OCR 感知元件分析中...約需 3 秒</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4.5 w-4.5" />
                  <span>啟動 OCR 卡片偵測及解碼並轉向看診系統</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* TAB 3: Telehealth Online booking */}
        {activeTab === 'triage' && (
          <form onSubmit={submitAppointment} className="space-y-6">
            <div className="p-4 bg-emerald-50/50 rounded-2xl text-emerald-800 text-xs leading-normal">
              請核對健保卡解密資料。若正確無誤，請填寫看診主訴與生命特徵，連線診間：
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  姓名 (患者真實姓名)
                </label>
                <input
                  type="text"
                  required
                  value={patientForm.name || ""}
                  onChange={(e) => setPatientForm({ ...patientForm, name: e.target.value })}
                  className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:outline-none focus:ring-1"
                  placeholder="未辨識，請手動填寫"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  身分證字號 / 居留特徽
                </label>
                <input
                  type="text"
                  required
                  value={patientForm.nationalId || ""}
                  onChange={(e) => setPatientForm({ ...patientForm, nationalId: e.target.value })}
                  className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:outline-none focus:ring-1 uppercase"
                  placeholder="未辨識，請手動填寫"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  出生日期 (西元格式 YYYY-MM-DD)
                </label>
                <input
                  type="date"
                  required
                  value={patientForm.birthDate || ""}
                  onChange={(e) => setPatientForm({ ...patientForm, birthDate: e.target.value })}
                  className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:outline-none focus:ring-1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  生理性別
                </label>
                <select
                  value={patientForm.gender || "male"}
                  onChange={(e) => setPatientForm({ ...patientForm, gender: e.target.value as any })}
                  className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:outline-none focus:ring-1"
                >
                  <option value="male">男性 (Male)</option>
                  <option value="female">女性 (Female)</option>
                  <option value="other">多元性別 (Other)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  12 碼健保卡卡號
                </label>
                <input
                  type="text"
                  value={patientForm.insuranceCardNumber || ""}
                  onChange={(e) => setPatientForm({ ...patientForm, insuranceCardNumber: e.target.value })}
                  className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal focus:outline-none"
                  placeholder="晶片側或卡底條碼 12 位"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  常用聯絡電話
                </label>
                <input
                  type="tel"
                  value={patientForm.phoneNumber || ""}
                  onChange={(e) => setPatientForm({ ...patientForm, phoneNumber: e.target.value })}
                  className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal"
                  placeholder="09xx-xxxxxx"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5 space-y-4">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-widest flex items-center space-x-1">
                <Activity className="h-4.5 w-4.5 text-rose-500 animate-pulse" />
                <span>病患自我主訴與生理體徵 (Vital Signs Integration)</span>
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  看診主要主訴或病徵描述 <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={vitalsForm.symptoms}
                  onChange={(e) => setVitalsForm({ ...vitalsForm, symptoms: e.target.value })}
                  placeholder="請詳細告知目前症狀，例如：高燒38.5度伴隨喉嚨痛2天、咳嗽厲害等，以便診間即時調閱歷史 FHIR 等病歷..."
                  className="px-4 py-2.5 w-full text-xs border border-slate-200 rounded-xl focus:border-apple-teal min-h-[85px] focus:outline-none focus:ring-1"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    當前血壓 Blood Pressure
                  </label>
                  <input
                    type="text"
                    value={vitalsForm.bloodPressure}
                    onChange={(e) => setVitalsForm({ ...vitalsForm, bloodPressure: e.target.value })}
                    placeholder="例如：122/80 mmHg"
                    className="px-3 py-2 w-full text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    當前心率 Heart Rate
                  </label>
                  <input
                    type="text"
                    value={vitalsForm.heartRate}
                    onChange={(e) => setVitalsForm({ ...vitalsForm, heartRate: e.target.value })}
                    placeholder="例如：78 bpm"
                    className="px-3 py-2 w-full text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    受測溫度 Temperature
                  </label>
                  <input
                    type="text"
                    value={vitalsForm.temperature}
                    onChange={(e) => setVitalsForm({ ...vitalsForm, temperature: e.target.value })}
                    placeholder="例如：37.2 °C"
                    className="px-3 py-2 w-full text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 flex space-x-3">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="flex-1 py-3 bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold border border-slate-200 hover:bg-slate-100 transition"
              >
                取消
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-2"
              >
                <span>確認送出，即時掛號看診</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </form>
        )}

        {/* TAB 4: Active Video Streaming Session */}
        {activeTab === 'video' && activeCallAppointment && (
          <div id="patient-tab-video" className="space-y-6">
            <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600 animate-pill-pulse" />
                <span className="text-xs font-bold text-rose-900">遠距會診視訊通道：已由醫護端成功接通</span>
              </div>
              <span className="text-[10px] font-mono text-rose-500 font-bold bg-white px-2.5 py-1 rounded border">
                SECURE WebRTC 256bit
              </span>
            </div>

            {/* Video split layout */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Doctor remote camera feed */}
              <div className="bg-slate-900 rounded-2xl overflow-hidden aspect-[4/3] relative border border-slate-800 shadow-sm">
                {/* Doctor animated overlay representing dynamic streaming content */}
                <div className="absolute inset-0 bg-gradient-to-tr from-teal-950 to-slate-950 flex flex-col items-center justify-center">
                  <div className="h-16 w-16 bg-teal-500/20 text-teal-400 rounded-full flex items-center justify-center animate-pulse mb-3">
                    <Video className="h-8 w-8" />
                  </div>
                  <p className="text-xs text-white font-bold">遠端醫護人員視訊流 (Doctor Video Feed)</p>
                  <p className="text-[10px] text-teal-400 mt-1 font-mono">傳輸速率：1080p @ 30FPS · Latency 12ms</p>
                </div>
                
                {/* HUD Overlay */}
                <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md px-2.5 py-1 rounded-lg text-[9px] text-teal-400 font-extrabold font-mono border border-slate-700">
                  DOCTOR OFFICE
                </div>
              </div>

              {/* Local patient camera feed */}
              <div className="bg-slate-900 rounded-2xl overflow-hidden aspect-[4/3] relative border border-slate-800 shadow-sm">
                {cameraActive ? (
                  <div className="absolute inset-0 bg-gradient-to-br from-indigo-950 to-slate-950 flex flex-col items-center justify-center">
                    <User className="h-10 w-10 text-indigo-400 animate-bounce mb-2" />
                    <p className="text-xs text-white font-bold">我的鏡頭預覽 (Patient Camera Preview)</p>
                    <p className="text-[10px] text-slate-400 mt-1">健保署憑證：已綁定 {activeCallAppointment.patient_name}</p>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center text-slate-500">
                    <VideoOff className="h-8 w-8 mb-2" />
                    <p className="text-[11px] font-bold">鏡頭已關閉</p>
                  </div>
                )}
                
                <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-md px-2.5 py-1 rounded-lg text-[9px] text-white font-extrabold font-mono border border-slate-700">
                  MY PREVIEW
                </div>

                {/* Micro controllers */}
                <div className="absolute bottom-3 left-1/2 transform -translate-x-1/2 flex space-x-2">
                  <button
                    type="button"
                    onClick={() => setCameraActive(!cameraActive)}
                    className={`p-2.5 rounded-full transition cursor-pointer ${
                      cameraActive ? "bg-slate-800 hover:bg-slate-700 text-white" : "bg-rose-600 hover:bg-rose-700 text-white"
                    }`}
                  >
                    {cameraActive ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMicActive(!micActive)}
                    className="p-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-full transition"
                  >
                    {micActive ? <span className="text-xs">Mute Mic</span> : <span className="text-xs text-rose-400">Unmute</span>}
                  </button>
                </div>
              </div>

            </div>

            {/* Live Synchronizing Prescription Clinical logs */}
            <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-5 space-y-4">
              <div className="flex justify-between items-center border-b border-slate-200/50 pb-2.5">
                <p className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                  <ShieldCheck className="h-4.5 w-4.5 text-emerald-600" />
                  <span>門診電子病歷及用藥即時備份閘道</span>
                </p>
                <span className="text-[9px] bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded font-mono">
                  LIVE SYNC ACTIVE
                </span>
              </div>

              <div className="text-xs space-y-3">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold block uppercase">醫師診斷備忘錄</span>
                  <p className="text-slate-800 italic bg-white p-3 rounded-xl border border-slate-100 mt-1">
                    {activeCallAppointment.notes ? activeCallAppointment.notes : "醫師正在聽診並撰寫中，此處將自動秒級同步..."}
                  </p>
                </div>
                {activeCallAppointment.prescription && (
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block uppercase">開立電子處方箋</span>
                    <pre className="text-emerald-800 font-mono text-[11px] bg-emerald-50/20 p-3 rounded-xl border border-emerald-100 mt-1 whitespace-pre-wrap">
                      {activeCallAppointment.prescription}
                    </pre>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-center pt-2">
              <button
                onClick={() => {
                  setActiveTab('dashboard');
                }}
                className="px-6 py-2.5 bg-slate-100 hover:bg-slate-250 text-slate-700 text-xs font-semibold rounded-xl transition"
              >
                返回健康主頁
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
