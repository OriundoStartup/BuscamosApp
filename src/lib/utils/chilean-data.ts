/**
 * Regiones y Comunas de Chile para filtros y formularios de emergencia
 */

export interface RegionData {
  region: string;
  comunas: string[];
}

export const CHILE_REGIONES: RegionData[] = [
  {
    region: 'Región Metropolitana de Santiago',
    comunas: [
      'Santiago', 'Cerrillos', 'Cerro Navia', 'Conchalí', 'El Bosque', 'Estación Central',
      'Huechuraba', 'Independencia', 'La Cisterna', 'La Florida', 'La Granja', 'La Pintana',
      'La Reina', 'Las Condes', 'Lo Barnechea', 'Lo Espejo', 'Lo Prado', 'Macul', 'Maipú',
      'Ñuñoa', 'Pedro Aguirre Cerda', 'Peñalolén', 'Providencia', 'Pudahuel', 'Quilicura',
      'Quinta Normal', 'Recoleta', 'Renca', 'San Joaquín', 'San Miguel', 'San Ramón',
      'Vitacura', 'Puente Alto', 'Pirque', 'San José de Maipo', 'Colina', 'Lampa', 'Tiltil',
      'San Bernardo', 'Buin', 'Calera de Tango', 'Paine', 'Melipilla', 'Alhué', 'Curacaví',
      'María Pinto', 'San Pedro', 'Talagante', 'El Monte', 'Isla de Maipo', 'Padre Hurtado', 'Peñaflor'
    ],
  },
  {
    region: 'Región de Valparaíso',
    comunas: [
      'Valparaíso', 'Viña del Mar', 'Concón', 'Quilpué', 'Villa Alemana', 'Limache', 'Olmué',
      'Quillota', 'La Calera', 'San Antonio', 'Cartagena', 'El Quisco', 'El Tabo', 'Algarrobo',
      'Santo Domingo', 'Los Andes', 'San Felipe'
    ],
  },
  {
    region: 'Región del Biobío',
    comunas: [
      'Concepción', 'Coronel', 'Chiguayante', 'Hualpén', 'Hualqui', 'Lota', 'Penco',
      'San Pedro de la Paz', 'Santa Juana', 'Talcahuano', 'Tomé', 'Los Ángeles', 'Chillán'
    ],
  },
  {
    region: 'Región de Antofagasta',
    comunas: ['Antofagasta', 'Calama', 'Tocopilla', 'Mejillones', 'Taltal', 'San Pedro de Atacama'],
  },
  {
    region: 'Región de Coquimbo',
    comunas: ['La Serena', 'Coquimbo', 'Ovalle', 'Illapel', 'Vicuña', 'Salamanca', 'Los Vilos'],
  },
  {
    region: 'Región de O\'Higgins',
    comunas: ['Rancagua', 'Machalí', 'Graneros', 'Rengo', 'San Fernando', 'Pichilemu', 'Santa Cruz'],
  },
  {
    region: 'Región del Maule',
    comunas: ['Talca', 'Curicó', 'Linares', 'Constitución', 'Cauquenes', 'Parral', 'Molina'],
  },
  {
    region: 'Región de La Araucanía',
    comunas: ['Temuco', 'Padre Las Casas', 'Villarrica', 'Pucón', 'Angol', 'Victoria', 'Lautaro'],
  },
  {
    region: 'Región de Los Lagos',
    comunas: ['Puerto Montt', 'Puerto Varas', 'Osorno', 'Castro', 'Ancud', 'Quellón', 'Frutillar'],
  },
  {
    region: 'Otras Regiones',
    comunas: ['Arica', 'Iquique', 'Copiapó', 'Valdivia', 'Coyhaique', 'Punta Arenas'],
  },
];

export const ALL_COMUNAS: string[] = Array.from(
  new Set(CHILE_REGIONES.flatMap((r) => r.comunas))
).sort((a, b) => a.localeCompare(b, 'es'));

