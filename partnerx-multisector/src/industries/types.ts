import type { CatalogItem, Channel, IndustryId, Integration, PedroConfig, Resource, Role, Staff, Branch } from '../core/types';

export type NavKey =
  | 'inicio' | 'comercial' | 'operacional' | 'clientes' | 'conversaciones' | 'pipeline'
  | 'agenda' | 'pedidos' | 'cocina' | 'domicilios' | 'mesas' | 'carta' | 'catalogo'
  | 'campanas' | 'pedro' | 'admin' | 'integraciones' | 'configuracion' | 'ventas' | 'midinero';

export interface NavItem { key: NavKey; label: string; icon: string; module?: string; group: 'principal' | 'operacion' | 'crecimiento' | 'empresa' }

export interface ScriptLine { from: 'cliente' | 'pedro' | 'agente' | 'sistema'; text: string; action?: string }

export interface IndustryConfig {
  id: IndustryId;
  product: string; // Partner X Sports
  sector: string; // Centros deportivos
  tagline: string;
  pitch: string;
  company: string; // empresa ficticia de demostración
  accent: string; // tono secundario para la industria (sobre la paleta FACTECH)
  icon: string;
  terms: {
    booking: string; bookings: string; resource: string; resources: string;
    staff: string; staffPlural: string; service: string; services: string; agenda: string;
  };
  hours: [number, number];
  branches: Branch[];
  roles: Role[];
  staff: Staff[];
  resources: Resource[];
  catalog: CatalogItem[];
  pipeline: string[];
  channels: Channel[];
  nav: NavItem[];
  expenseCategories: string[];
  expenseBase: Record<string, number>; // gasto mensual de referencia por categoría
  segments: string[];
  integrations: Integration[];
  pedro: PedroConfig;
  script: { title: string; client: string; lines: ScriptLine[] };
  extraScripts: { title: string; client: string; lines: ScriptLine[] }[];
  /** Volumen de operaciones diarias de referencia para el generador. */
  dailyVolume: number;
  modules: Record<string, boolean>;
}
