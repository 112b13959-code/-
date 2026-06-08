/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import {
  Activity,
  Heart,
  Stethoscope,
  Sparkles,
  Layers,
  Database,
  Info,
  ExternalLink,
  ChevronRight,
  ShieldAlert,
  ServerCrash
} from "lucide-react";
import { Patient, Consultation } from "./types";
import { PatientPortal } from "./components/PatientPortal";
import { StaffWorkspace } from "./components/StaffWorkspace";
import { FHIRVisualizer } from "./components/FHIRVisualizer";
import { isSupabaseConfigured } from "./supabase";

type PortalMode = "patient" | "staff" | "select";

export default function App() {
  const [mode, setMode] = useState<PortalMode>("select");
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [selectedConsultation, setSelectedConsultation] = useState<Consultation | null>(null);
  const [showFhirInspector, setShowFhirInspector] = useState(false);

  // Parse location search query for URL routing compatibility
  useEffect(() => {
    const handleUrlParsing = () => {
      const params = new URLSearchParams(window.location.search);
      const urlMode = params.get("mode");
      if (urlMode === "patient") {
        setMode("patient");
      } else if (urlMode === "staff") {
        setMode("staff");
      } else {
        setMode("select");
      }
    };

    handleUrlParsing();
    window.addEventListener("popstate", handleUrlParsing);
    return () => window.removeEventListener("popstate", handleUrlParsing);
  }, []);

  const changePortalMode = (newMode: PortalMode) => {
    setMode(newMode);
    const newUrl = newMode === "select" ? "/" : `?mode=${newMode}`;
    window.history.pushState({ mode: newMode }, "", newUrl);
  };

  return (
    <div id="telehealth-ehr-app" className="min-h-screen bg-[#f5f5f7] flex flex-col text-slate-850">
      
      {/* Dynamic Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200/60 sticky top-0 z-50 flex-shrink-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Logo brand */}
          <div className="flex items-center space-x-2.5 cursor-pointer" onClick={() => changePortalMode("select")}>
            <div className="h-10 w-10 bg-teal-600 rounded-xl flex items-center justify-center text-white shadow-xs">
              <Stethoscope className="h-5.5 w-5.5" />
            </div>
            <div>
              <h1 className="font-sans font-extrabold text-[#1d1d1f] text-sm tracking-tight sm:text-base leading-tight">
                CareBridge
              </h1>
              <span className="text-[9px] text-teal-600 font-bold uppercase tracking-widest hidden sm:block">
                FHIR® Telemedicine & Unified EHR Gateway
              </span>
            </div>
          </div>

          {/* Quick Route Buttons */}
          <div className="flex items-center space-x-2">
            {mode !== "select" && (
              <button
                onClick={() => setShowFhirInspector(!showFhirInspector)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 border ${
                  showFhirInspector
                    ? "bg-teal-500/10 text-teal-700 border-teal-200"
                    : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600"
                }`}
              >
                <Layers className="h-4 w-4" />
                <span>{showFhirInspector ? "隱藏整合碼" : "顯示整合碼"}</span>
              </button>
            )}
            <button
              onClick={() => changePortalMode("patient")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === "patient"
                  ? "bg-teal-600 text-white shadow-xs shadow-teal-500/10"
                  : "bg-slate-50 hover:bg-slate-100 text-slate-600"
              }`}
            >
              病患預約門戶
            </button>
            <button
              onClick={() => changePortalMode("staff")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                mode === "staff"
                  ? "bg-teal-600 text-white shadow-xs shadow-teal-500/10"
                  : "bg-slate-50 hover:bg-slate-100 text-slate-600"
              }`}
            >
              醫事人員診間
            </button>
          </div>

        </div>
      </header>

      {/* Main Panel Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col min-h-0 bg-[#020000]">
        
        {mode === "select" && (
          <div id="landing-portal-options" className="flex-1 flex flex-col items-center justify-center max-w-4xl mx-auto py-8 space-y-10">
            <div className="text-center space-y-4 max-w-2xl">
              <div className="inline-flex items-center space-x-1.5 bg-emerald-50 border border-emerald-200/50 text-emerald-800 px-3 py-1 rounded-full text-xs font-bold shadow-2xs">
                <Sparkles className="h-4 w-4 text-emerald-600 animate-pulse" />
                <span>Apple Health風格 & Supabase 即時同步架構</span>
              </div>
              <h2 className="font-sans font-black text-slate-900 text-3xl sm:text-5xl tracking-tight leading-none text-balance">
                CareBridge 遠距醫療暨網關整合系統
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                結合多模態 AI 對健保卡影像、特徵卡號進行精準 OCR，並將出生日的<b>民國年份</b>自動換算爲西元(YYYY-MM-DD)，免除人工登錄錯誤，病歷處方與即時會診影像皆符合全國 HL7® FHIR® 標準電子病歷架構。
              </p>
            </div>

            {/* Supabase backend active status notification */}
            <div className="w-full bg-white rounded-3xl border border-slate-100 p-5 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center space-x-3 text-left">
                <div className={`p-3 rounded-2xl ${isSupabaseConfigured ? "bg-emerald-50 text-emerald-600" : "bg-teal-50 text-teal-600"}`}>
                  <Database className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
                    <span>資料儲存層狀態 (Database Connectivity Level)</span>
                    <span className={`h-2 w-2 rounded-full ${isSupabaseConfigured ? "bg-emerald-500 animate-pulse" : "bg-amber-500 animate-pill-pulse"}`} />
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-1 max-w-md">
                    {isSupabaseConfigured 
                      ? "✓ Supabase 雲端伺服器連線成功。使用者註冊、卡片儲存與即時心率皆已部署雲端保存。" 
                      : "ⓘ 偵測到 Supabase 環域設定為 Local-Persistence。您不需設定金鑰，系統將以超擬真本地記憶體與 Postgres 哨兵進行秒級同步，支援全部看診流程！"}
                  </p>
                </div>
              </div>

              {!isSupabaseConfigured && (
                <div className="text-[10px] bg-slate-50 border px-3 py-2 rounded-2xl text-slate-500 leading-normal max-w-xs text-left">
                  <b>💡 開發密件提示：</b><br />
                  若欲部署至真實 Supabase，請在專案根目錄 <span className="font-mono">.env</span> 設定 <b>VITE_SUPABASE_URL</b> 與 <b>VITE_SUPABASE_ANON_KEY</b> 即可無縫接軌！
                </div>
              )}
            </div>

            {/* Split Portal Selection Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
              
              <button
                onClick={() => changePortalMode("patient")}
                className="bg-white border border-slate-200/80 hover:border-teal-500 rounded-3xl p-6 sm:p-8 text-left transition-apple hover:shadow-lg group flex flex-col justify-between space-y-6 cursor-pointer hover:scale-[1.01]"
              >
                <div className="space-y-4">
                  <div className="h-10 w-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center font-bold text-xs uppercase tracking-wider">
                    患者端
                  </div>
                  <h3 className="font-sans font-black text-slate-900 text-lg group-hover:text-teal-600 transition">
                    A. 病患門診掛號端 (Patient Portal)
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    提供使用者註冊、健保卡 OCR 辨識自動建檔、線上症狀主訴登記與即時生命特徵記錄，醫師允許後即可進入安全 WebRTC 遠距診療視訊與接收電子用藥指示。
                  </p>
                </div>
                <div className="text-xs font-bold text-teal-600 inline-flex items-center group-hover:translate-x-1.5 transition-transform">
                  健康登記大廳入口 →
                </div>
              </button>

              <button
                onClick={() => changePortalMode("staff")}
                className="bg-white border border-slate-200/80 hover:border-teal-500 rounded-3xl p-6 sm:p-8 text-left transition-apple hover:shadow-lg group flex flex-col justify-between space-y-6 cursor-pointer hover:scale-[1.01]"
              >
                <div className="space-y-4">
                  <div className="h-10 w-10 bg-teal-50 text-teal-600 rounded-xl flex items-center justify-center font-bold text-xs uppercase tracking-wider">
                    醫護端
                  </div>
                  <h3 className="font-sans font-black text-slate-900 text-lg group-hover:text-teal-600 transition">
                    B. 醫事人員工作桌 (Physician Desk)
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    醫護人員專屬儀表板。提供看診患者管理、聽診病誌書寫、電子處方開立（含多種常見病症預載模板），以及一鍵將紙本病歷完整轉譯至國際 HL7® FHIR® 代碼。
                  </p>
                </div>
                <div className="text-xs font-bold text-teal-600 inline-flex items-center group-hover:translate-x-1.5 transition-transform">
                  遠距視訊診療桌入口 →
                </div>
              </button>

            </div>

            {/* Footer technology declaration */}
            <div className="text-center font-mono text-[9px] text-[#8e8e93]">
              CareBridge System Platform · Complies with HL7 FHIR Patient / Group / Encounter / MedicationRequest R4
            </div>
          </div>
        )}

        {/* Dynamic Multi-portal layout */}
        {mode !== "select" && (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
            {/* Main Portal View */}
            <div className={`${showFhirInspector ? "lg:col-span-7" : "lg:col-span-12"} flex flex-col min-h-0`}>
              {mode === "patient" ? (
                <PatientPortal
                  onSelectPatient={setSelectedPatient}
                  onSelectConsultation={setSelectedConsultation}
                />
              ) : (
                <StaffWorkspace
                  selectedPatient={selectedPatient}
                  selectedConsultation={selectedConsultation}
                  onSelectPatient={setSelectedPatient}
                  onSelectConsultation={setSelectedConsultation}
                />
              )}
            </div>

            {/* Right Side HL7 FHIR Code Inspection board */}
            {showFhirInspector && (
              <div className="lg:col-span-5 flex flex-col min-h-0">
                <FHIRVisualizer
                  currentPatient={selectedPatient}
                  currentConsultation={selectedConsultation}
                />
              </div>
            )}
          </div>
        )}

      </main>

      {/* Bottom Global Footer Description */}
      <footer className="bg-slate-900 text-slate-400 border-t border-slate-750 py-4 flex-shrink-0">
        <div className="max-w-7xl mx-auto px-4 text-center flex flex-col sm:flex-row justify-between items-center gap-2 text-[10px]">
          <p>© 2026 CareBridge FHIR 遠距視訊醫療平台 · 版權所有</p>
          <div className="flex space-x-3 text-slate-500 font-mono">
            <span>伺服級別: V4.0.1 Compliant</span>
            <span>·</span>
            <span>Supabase Gateway: {isSupabaseConfigured ? "Production Active" : "Emulated Fallback"}</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
