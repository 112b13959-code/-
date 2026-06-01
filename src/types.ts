/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Patient {
  id: string; // matches nationalId / NHI Card ID
  name: string;
  nationalId: string;
  birthDate: string; // YYYY-MM-DD
  gender: "male" | "female" | "other";
  phoneNumber?: string;
  insuranceCardNumber?: string;
  fhirJson?: string; // Stringified FHIR Patient Resource
  createdAt: string;
  updatedAt: string;
}

export interface Consultation {
  id: string;
  patientId: string;
  patientName: string;
  status: "scheduled" | "active" | "completed" | "cancelled";
  symptoms: string;
  bloodPressure?: string;
  heartRate?: string;
  temperature?: string;
  notes?: string;
  prescription?: string; // Doctor's medical orders
  fhirEncounterJson?: string; // Stringified FHIR Encounter Resource
  createdAt: string;
  updatedAt: string;
}

// Minimal HL7 FHIR v4 Structure Interfaces for demo validation
export interface FHIRIdentifier {
  use?: string;
  system?: string;
  value?: string;
}

export interface FHIRName {
  use?: string;
  text?: string;
  family?: string;
  given?: string[];
}

export interface FHIRTelecom {
  system?: string;
  value?: string;
  use?: string;
}

export interface FHIRPatientResource {
  resourceType: "Patient";
  id: string;
  active: boolean;
  name: FHIRName[];
  telecom?: FHIRTelecom[];
  gender: "male" | "female" | "other" | "unknown";
  birthDate: string;
  identifier: FHIRIdentifier[];
}

export interface FHIREncounterResource {
  resourceType: "Encounter";
  id: string;
  status: "planned" | "arrived" | "triaged" | "in-progress" | "onleave" | "finished" | "cancelled";
  class: {
    system: string;
    code: string;
    display: string;
  };
  subject: {
    reference: string;
    display: string;
  };
  reasonCode?: {
    text: string;
  }[];
  period?: {
    start: string;
    end?: string;
  };
}
