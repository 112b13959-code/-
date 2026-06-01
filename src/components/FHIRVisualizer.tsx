/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { FileCode, Layers, Info, Check, Copy, HardDrive } from "lucide-react";
import { Patient, Consultation, FHIRPatientResource, FHIREncounterResource } from "../types";

interface FHIRVisualizerProps {
  currentPatient?: Patient | null;
  currentConsultation?: Consultation | null;
}

// Convert model records directly into valid standard HL7 FHIR v4 objects
export function generateFHIRPatient(patient: Patient): FHIRPatientResource {
  return {
    resourceType: "Patient",
    id: patient.id,
    active: true,
    name: [
      {
        use: "official",
        text: patient.name,
      },
    ],
    telecom: patient.phoneNumber
      ? [
          {
            system: "phone",
            value: patient.phoneNumber,
            use: "mobile",
          },
        ]
      : [],
    gender: patient.gender,
    birthDate: patient.birthDate,
    identifier: [
      {
        use: "official",
        system: "https://www.nhi.gov.tw/id",
        value: patient.nationalId,
      },
      patient.insuranceCardNumber
        ? {
            use: "secondary",
            system: "https://www.nhi.gov.tw/insurance-card",
            value: patient.insuranceCardNumber,
          }
        : {},
    ].filter((item) => item.value),
  };
}

export function generateFHIREncounter(
  consultation: Consultation,
  patient: Patient
): FHIREncounterResource {
  return {
    resourceType: "Encounter",
    id: consultation.id,
    status:
      consultation.status === "scheduled"
        ? "planned"
        : consultation.status === "active"
        ? "in-progress"
        : consultation.status === "completed"
        ? "finished"
        : "cancelled",
    class: {
      system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
      code: "VR",
      display: "virtual",
    },
    subject: {
      reference: `Patient/${patient.id}`,
      display: patient.name,
    },
    reasonCode: [
      {
        text: consultation.symptoms,
      },
    ],
    period: {
      start: consultation.createdAt,
      ...(consultation.status === "completed"
        ? { end: consultation.updatedAt }
        : {}),
    },
  };
}

export const FHIRVisualizer: React.FC<FHIRVisualizerProps> = ({
  currentPatient,
  currentConsultation,
}) => {
  const [activeTab, setActiveTab] = useState<"patient" | "encounter">("patient");
  const [copied, setCopied] = useState(false);

  // Generate objects dynamically fallback to samples if none selected
  const activePatientObj: Patient = currentPatient || {
    id: "sample-999",
    name: "張臨床",
    nationalId: "F123456789",
    birthDate: "1988-11-20",
    gender: "male",
    phoneNumber: "0912-345-678",
    insuranceCardNumber: "000088889999",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const activeConsultationObj: Consultation = currentConsultation || {
    id: "encounter-sample",
    patientId: activePatientObj.id,
    patientName: activePatientObj.name,
    status: "active",
    symptoms: "高燒且伴隨劇烈咳嗽三天，喉嚨腫痛",
    bloodPressure: "128/82 mmHg",
    heartRate: "78 bpm",
    temperature: "38.6 °C",
    notes: "疑似上呼吸道感染，聽診可聞微弱囉音。",
    prescription: "1. Acetaminophen 500mg QID\n2. Cough mixture 10ml TID PC",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const fhirPatient = generateFHIRPatient(activePatientObj);
  const fhirEncounter = generateFHIREncounter(activeConsultationObj, activePatientObj);

  const activePayload = activeTab === "patient" ? fhirPatient : fhirEncounter;
  const jsonString = JSON.stringify(activePayload, null, 2);

  const handleCopy = () => {
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div id="fhir-visualizer-section" className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden h-full flex flex-col">
      {/* Header */}
      <div className="bg-slate-900 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Layers className="h-5 w-5 text-teal-400" />
          <h3 className="font-sans font-semibold text-white tracking-wide">
            HL7® FHIR® v4.0.1 國際醫療標準格式
          </h3>
        </div>
        <div className="flex items-center space-x-1.5 bg-slate-800 text-xs text-slate-300 px-2.5 py-1 rounded-md border border-slate-700">
          <HardDrive className="h-3.5 w-3.5 text-teal-400" />
          <span>串接格式：JSON</span>
        </div>
      </div>

      {/* Tabs and Copy */}
      <div className="border-b border-safe-100 bg-slate-50 px-4 py-2.5 flex items-center justify-between flex-wrap gap-2">
        <div className="flex space-x-1 bg-slate-200/60 p-1 rounded-lg">
          <button
            id="tab-fhir-patient"
            onClick={() => setActiveTab("patient")}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-all ${
              activeTab === "patient"
                ? "bg-white text-slate-800 shadow-sm"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <div className="flex items-center space-x-1.5">
              <FileCode className="h-3.5 w-3.5" />
              <span>Patient (患者資源)</span>
            </div>
          </button>
          <button
            id="tab-fhir-encounter"
            onClick={() => setActiveTab("encounter")}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-all ${
              activeTab === "encounter"
                ? "bg-white text-slate-800 shadow-sm"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <div className="flex items-center space-x-1.5">
              <FileCode className="h-3.5 w-3.5" />
              <span>Encounter (診療事件)</span>
            </div>
          </button>
        </div>

        <button
          id="btn-copy-fhir-json"
          onClick={handleCopy}
          className="flex items-center space-x-1.5 bg-white border border-slate-200 hover:border-teal-500 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition hover:text-teal-600 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-500" />
              <span className="text-emerald-500">已複製 JSON</span>
            </>
          ) : (
            <>
              <Copy className="h-1.5 w-3.5" />
              <span>複製 JSON</span>
            </>
          )}
        </button>
      </div>

      {/* Code Area */}
      <div className="flex-1 p-0 relative min-h-0">
        <pre className="absolute inset-0 m-0 p-5 bg-slate-950 text-emerald-400 font-mono text-xs overflow-auto leading-relaxed select-all selection:bg-slate-800">
          <code>{jsonString}</code>
        </pre>
      </div>

      {/* Guide Banner */}
      <div className="bg-teal-50/70 border-t border-teal-100/50 p-4 leading-normal flex items-start space-x-3">
        <Info className="h-5 w-5 text-teal-600 mt-0.5 flex-shrink-0" />
        <div className="text-xs text-teal-800 space-y-1">
          <p className="font-semibold text-teal-900">FHIR 技術鏈結說明：</p>
          <p>
            本平台患者資料(Patient)與視訊紀錄(Encounter)均透過後端轉譯爲
            HL7® FHIR® 國際醫療資訊交換標準，提供病歷編碼安全查核。
          </p>
          <div className="flex flex-wrap gap-2 mt-2">
            <span className="bg-white px-2 py-0.5 rounded border border-teal-200 font-mono text-[10px]">Active=True</span>
            <span className="bg-white px-2 py-0.5 rounded border border-teal-200 font-mono text-[10px]">system: nhi.gov.tw</span>
            <span className="bg-white px-2 py-0.5 rounded border border-teal-200 font-mono text-[10px]">class: VR (Virtual)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
