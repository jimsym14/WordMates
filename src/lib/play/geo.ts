/**
 * Shared geography atlas & Flag Dash pure logic (used by Flag Dash & Borderline).
 * Pure TypeScript (no 'use client', no React/Firebase imports).
 */
import { rng } from './engine';
import type { BotLevel } from './modes';

export type GeoRegion = 'Europe' | 'Americas' | 'Asia' | 'Africa' | 'Oceania';
export type FlagRegionFilter = 'World' | GeoRegion | 'Tricky Twins';
export type FlagInputMode = 'choices' | 'type';

export interface CountryEntry {
  code: string;
  numericId: string;
  name: string;
  aliases?: string[];
  region: GeoRegion;
  capital: string;
  commonCapital?: string;
  capitalAliases?: string[];
  capitalLat?: number;
  capitalLon?: number;
  neighbors?: string[];
  lat: number;
  lon: number;
  tier: 1 | 2 | 3;
  lookalikes?: string[];
  fact: string;
}

export interface FlagSetup {
  region: FlagRegionFilter;
  inputMode: FlagInputMode;
  count: number;
}

export interface FlagAnswerLog {
  code: string;
  guess: string;
  correct: boolean;
  elapsedMs: number;
  hintUsed: boolean;
  points: number;
}

import { FLAG_REGIONS, FLAG_RULES } from './options';
export { FLAG_REGIONS, FLAG_RULES };

export const COUNTRIES: CountryEntry[] = [
  // ── Europe (34) ──
  { code: 'FR', numericId: '250', name: 'France', region: 'Europe', capital: 'Paris', capitalLat: 48.86, capitalLon: 2.35, neighbors: ['Spain', 'Germany', 'Italy', 'Belgium'], lat: 46.23, lon: 2.21, tier: 1, lookalikes: ['NL', 'IE', 'IT', 'RO'], fact: 'France spans 12 time zones thanks to its overseas territories.' },
  { code: 'DE', numericId: '276', name: 'Germany', region: 'Europe', capital: 'Berlin', capitalLat: 52.52, capitalLon: 13.41, neighbors: ['France', 'Poland', 'Austria', 'Netherlands'], lat: 51.17, lon: 10.45, tier: 1, lookalikes: ['BE', 'AT', 'ES'], fact: 'Germany is home to over 20,000 castles.' },
  { code: 'IT', numericId: '380', name: 'Italy', region: 'Europe', capital: 'Rome', capitalAliases: ['roma'], capitalLat: 41.9, capitalLon: 12.5, neighbors: ['France', 'Switzerland', 'Austria', 'Slovenia'], lat: 41.87, lon: 12.57, tier: 1, lookalikes: ['IE', 'MX', 'HU', 'FR'], fact: 'Two independent countries — Vatican City and San Marino — sit inside Italy.' },
  { code: 'ES', numericId: '724', name: 'Spain', region: 'Europe', capital: 'Madrid', capitalLat: 40.42, capitalLon: -3.7, neighbors: ['Portugal', 'France'], lat: 40.46, lon: -3.75, tier: 1, lookalikes: ['PT', 'DE', 'CO'], fact: 'Spain’s national anthem has no official lyrics.' },
  { code: 'GB', numericId: '826', name: 'United Kingdom', aliases: ['uk', 'britain', 'great britain', 'england'], region: 'Europe', capital: 'London', capitalLat: 51.51, capitalLon: -0.13, neighbors: ['Ireland'], lat: 55.38, lon: -3.44, tier: 1, lookalikes: ['AU', 'NZ', 'IS'], fact: 'The Union Jack combines the crosses of St. George, St. Andrew, and St. Patrick.' },
  { code: 'PT', numericId: '620', name: 'Portugal', region: 'Europe', capital: 'Lisbon', capitalAliases: ['lisboa'], capitalLat: 38.72, capitalLon: -9.14, neighbors: ['Spain'], lat: 39.4, lon: -8.22, tier: 1, lookalikes: ['ES', 'HU', 'IT'], fact: 'Portugal is the world’s largest producer of cork.' },
  { code: 'NL', numericId: '528', name: 'Netherlands', aliases: ['holland', 'the netherlands'], region: 'Europe', capital: 'Amsterdam', capitalLat: 52.37, capitalLon: 4.9, neighbors: ['Germany', 'Belgium'], lat: 52.13, lon: 5.29, tier: 1, lookalikes: ['LU', 'FR', 'RU', 'HR'], fact: 'About a third of the Netherlands lies below sea level.' },
  { code: 'BE', numericId: '056', name: 'Belgium', region: 'Europe', capital: 'Brussels', capitalAliases: ['bruxelles', 'brussel'], capitalLat: 50.85, capitalLon: 4.35, neighbors: ['France', 'Netherlands', 'Germany'], lat: 50.5, lon: 4.47, tier: 1, lookalikes: ['DE', 'RO', 'TD'], fact: 'Belgium’s flag uses a rare 13:15 vertical aspect ratio.' },
  { code: 'CH', numericId: '756', name: 'Switzerland', region: 'Europe', capital: 'Bern', capitalAliases: ['berne'], capitalLat: 46.95, capitalLon: 7.45, neighbors: ['France', 'Germany', 'Italy', 'Austria'], lat: 46.82, lon: 8.23, tier: 1, lookalikes: ['DK', 'AT', 'NO'], fact: 'Switzerland and Vatican City are the only countries with square national flags.' },
  { code: 'AT', numericId: '040', name: 'Austria', region: 'Europe', capital: 'Vienna', capitalAliases: ['wien'], capitalLat: 48.21, capitalLon: 16.37, neighbors: ['Germany', 'Switzerland', 'Italy', 'Hungary'], lat: 47.52, lon: 14.55, tier: 1, lookalikes: ['LV', 'PL', 'CH'], fact: 'Austria’s red-white-red flag dates back to the 12th century.' },
  { code: 'SE', numericId: '752', name: 'Sweden', region: 'Europe', capital: 'Stockholm', capitalLat: 59.33, capitalLon: 18.07, neighbors: ['Norway', 'Finland'], lat: 60.13, lon: 18.64, tier: 1, lookalikes: ['NO', 'FI', 'DK', 'UA'], fact: 'Sweden has over 267,000 islands — more than any other country.' },
  { code: 'NO', numericId: '578', name: 'Norway', region: 'Europe', capital: 'Oslo', capitalLat: 59.91, capitalLon: 10.75, neighbors: ['Sweden', 'Finland', 'Russia'], lat: 60.47, lon: 8.47, tier: 1, lookalikes: ['IS', 'DK', 'SE', 'FI'], fact: 'Norway’s flag hides six other flags inside its design.' },
  { code: 'DK', numericId: '208', name: 'Denmark', region: 'Europe', capital: 'Copenhagen', capitalAliases: ['kobenhavn'], capitalLat: 55.68, capitalLon: 12.57, neighbors: ['Germany'], lat: 56.26, lon: 9.5, tier: 1, lookalikes: ['CH', 'NO', 'SE'], fact: 'Denmark’s Dannebrog is the oldest continuously used national flag.' },
  { code: 'FI', numericId: '246', name: 'Finland', region: 'Europe', capital: 'Helsinki', capitalLat: 60.17, capitalLon: 24.94, neighbors: ['Sweden', 'Norway', 'Russia'], lat: 61.92, lon: 25.75, tier: 1, lookalikes: ['SE', 'NO', 'GR', 'IS'], fact: 'Finland has roughly 3 million saunas for 5.5 million people.' },
  { code: 'IS', numericId: '352', name: 'Iceland', region: 'Europe', capital: 'Reykjavik', capitalLat: 64.15, capitalLon: -21.94, lat: 64.96, lon: -19.02, tier: 2, lookalikes: ['NO', 'DK', 'FI', 'GB'], fact: 'Iceland has no mosquitoes and no standing army.' },
  { code: 'IE', numericId: '372', name: 'Ireland', region: 'Europe', capital: 'Dublin', capitalLat: 53.35, capitalLon: -6.26, neighbors: ['United Kingdom'], lat: 53.14, lon: -7.69, tier: 1, lookalikes: ['CI', 'IT', 'FR'], fact: 'Swap green and orange on Ireland’s flag and you get Côte d’Ivoire.' },
  { code: 'PL', numericId: '616', name: 'Poland', region: 'Europe', capital: 'Warsaw', capitalAliases: ['warszawa'], capitalLat: 52.23, capitalLon: 21.01, neighbors: ['Germany', 'Czechia', 'Slovakia', 'Ukraine'], lat: 51.92, lon: 19.15, tier: 1, lookalikes: ['ID', 'MC', 'AT', 'SG'], fact: 'Flip Poland’s flag upside down and you get Indonesia or Monaco.' },
  { code: 'GR', numericId: '300', name: 'Greece', region: 'Europe', capital: 'Athens', capitalAliases: ['athina', 'athinai'], capitalLat: 37.98, capitalLon: 23.73, neighbors: ['Bulgaria', 'Turkey'], lat: 39.07, lon: 21.82, tier: 1, lookalikes: ['FI', 'UY', 'IL'], fact: 'Greece’s nine stripes match the syllables of its motto for freedom.' },
  { code: 'UA', numericId: '804', name: 'Ukraine', region: 'Europe', capital: 'Kyiv', capitalAliases: ['kiev'], capitalLat: 50.45, capitalLon: 30.52, neighbors: ['Poland', 'Romania', 'Hungary', 'Russia'], lat: 48.38, lon: 31.17, tier: 1, lookalikes: ['SE', 'KZ', 'PL'], fact: 'Ukraine’s blue-and-yellow stands for sky over golden wheat fields.' },
  { code: 'RO', numericId: '642', name: 'Romania', region: 'Europe', capital: 'Bucharest', capitalAliases: ['bucuresti'], capitalLat: 44.43, capitalLon: 26.1, neighbors: ['Hungary', 'Bulgaria', 'Ukraine', 'Serbia'], lat: 45.94, lon: 24.97, tier: 2, lookalikes: ['TD', 'BE', 'HU'], fact: 'Romania and Chad share nearly identical flags — Romania’s blue is slightly lighter.' },
  { code: 'HU', numericId: '348', name: 'Hungary', region: 'Europe', capital: 'Budapest', capitalLat: 47.5, capitalLon: 19.04, neighbors: ['Austria', 'Slovakia', 'Romania', 'Croatia'], lat: 47.16, lon: 19.5, tier: 2, lookalikes: ['IT', 'BG', 'IR'], fact: 'Hungary is landlocked yet home to Central Europe’s largest lake, Balaton.' },
  { code: 'CZ', numericId: '203', name: 'Czechia', aliases: ['czech republic'], region: 'Europe', capital: 'Prague', capitalAliases: ['praha'], capitalLat: 50.08, capitalLon: 14.44, neighbors: ['Germany', 'Poland', 'Slovakia', 'Austria'], lat: 49.82, lon: 15.47, tier: 2, lookalikes: ['PH', 'SK', 'PL'], fact: 'Czechia has the highest beer consumption per capita in the world.' },
  { code: 'SK', numericId: '703', name: 'Slovakia', region: 'Europe', capital: 'Bratislava', capitalLat: 48.15, capitalLon: 17.11, neighbors: ['Czechia', 'Poland', 'Hungary', 'Austria'], lat: 48.67, lon: 19.7, tier: 3, lookalikes: ['SI', 'RU', 'RS', 'CZ'], fact: 'Slovakia has more than 6,000 caves, including ice caves.' },
  { code: 'SI', numericId: '705', name: 'Slovenia', region: 'Europe', capital: 'Ljubljana', capitalLat: 46.06, capitalLon: 14.51, neighbors: ['Italy', 'Austria', 'Croatia', 'Hungary'], lat: 46.15, lon: 14.99, tier: 3, lookalikes: ['SK', 'RU', 'RS', 'HR'], fact: 'Slovenia’s coat of arms shows Mount Triglav, its highest peak.' },
  { code: 'HR', numericId: '191', name: 'Croatia', region: 'Europe', capital: 'Zagreb', capitalLat: 45.81, capitalLon: 15.98, neighbors: ['Slovenia', 'Hungary', 'Serbia'], lat: 45.1, lon: 15.2, tier: 2, lookalikes: ['NL', 'RS', 'SI', 'PY'], fact: 'The necktie originated in Croatia in the 17th century.' },
  { code: 'RS', numericId: '688', name: 'Serbia', region: 'Europe', capital: 'Belgrade', capitalAliases: ['beograd'], capitalLat: 44.79, capitalLon: 20.45, neighbors: ['Hungary', 'Romania', 'Croatia', 'Bulgaria'], lat: 44.02, lon: 21.01, tier: 3, lookalikes: ['RU', 'SK', 'SI', 'HR'], fact: 'Serbia is one of the world’s top exporters of raspberries.' },
  { code: 'BG', numericId: '100', name: 'Bulgaria', region: 'Europe', capital: 'Sofia', capitalLat: 42.7, capitalLon: 23.32, neighbors: ['Romania', 'Greece', 'Serbia', 'Turkey'], lat: 42.73, lon: 25.49, tier: 2, lookalikes: ['HU', 'RU', 'IT'], fact: 'Bulgaria is the oldest country in Europe that hasn’t changed its name.' },
  { code: 'LU', numericId: '442', name: 'Luxembourg', region: 'Europe', capital: 'Luxembourg City', capitalAliases: ['luxembourg'], capitalLat: 49.61, capitalLon: 6.13, neighbors: ['France', 'Germany', 'Belgium'], lat: 49.82, lon: 6.13, tier: 3, lookalikes: ['NL', 'FR', 'RU'], fact: 'Public transport across all of Luxembourg is completely free.' },
  { code: 'LV', numericId: '428', name: 'Latvia', region: 'Europe', capital: 'Riga', capitalLat: 56.95, capitalLon: 24.11, neighbors: ['Estonia', 'Lithuania', 'Russia'], lat: 56.88, lon: 24.6, tier: 3, lookalikes: ['AT', 'LT', 'EE'], fact: 'More than half of Latvia is covered in forest.' },
  { code: 'LT', numericId: '440', name: 'Lithuania', region: 'Europe', capital: 'Vilnius', capitalLat: 54.69, capitalLon: 25.28, neighbors: ['Latvia', 'Poland', 'Russia'], lat: 55.17, lon: 23.88, tier: 3, lookalikes: ['LV', 'EE', 'CO'], fact: 'Lithuanian is one of the oldest surviving Indo-European languages.' },
  { code: 'EE', numericId: '233', name: 'Estonia', region: 'Europe', capital: 'Tallinn', capitalLat: 59.44, capitalLon: 24.75, neighbors: ['Latvia', 'Russia'], lat: 58.6, lon: 25.01, tier: 2, lookalikes: ['LV', 'LT', 'FI'], fact: 'Estonia lets citizens vote online in national elections.' },
  { code: 'RU', numericId: '643', name: 'Russia', region: 'Europe', capital: 'Moscow', capitalAliases: ['moskva'], capitalLat: 55.76, capitalLon: 37.62, neighbors: ['Finland', 'Ukraine', 'Kazakhstan', 'China'], lat: 61.52, lon: 105.32, tier: 1, lookalikes: ['SK', 'SI', 'RS', 'NL'], fact: 'Russia is larger in surface area than Pluto.' },
  { code: 'CY', numericId: '196', name: 'Cyprus', region: 'Europe', capital: 'Nicosia', capitalAliases: ['lefkosia'], capitalLat: 35.19, capitalLon: 33.38, lat: 35.13, lon: 33.43, tier: 3, lookalikes: ['GR', 'TR', 'IL'], fact: 'Cyprus is one of two countries whose flag features a map of itself.' },
  { code: 'MC', numericId: '492', name: 'Monaco', region: 'Europe', capital: 'Monaco', capitalLat: 43.74, capitalLon: 7.42, neighbors: ['France'], lat: 43.74, lon: 7.42, tier: 3, lookalikes: ['ID', 'PL', 'SG'], fact: 'Monaco is smaller than New York City’s Central Park.' },

  // ── Americas (24) ──
  { code: 'US', numericId: '840', name: 'United States', aliases: ['usa', 'us', 'america', 'united states of america'], region: 'Americas', capital: 'Washington, D.C.', capitalAliases: ['washington', 'washington dc', 'dc'], capitalLat: 38.91, capitalLon: -77.04, neighbors: ['Canada', 'Mexico'], lat: 37.09, lon: -95.71, tier: 1, lookalikes: ['MY', 'LR', 'CL'], fact: 'The U.S. flag’s 50-star layout was designed by a 17-year-old for a school project.' },
  { code: 'CA', numericId: '124', name: 'Canada', region: 'Americas', capital: 'Ottawa', capitalLat: 45.42, capitalLon: -75.7, neighbors: ['United States'], lat: 56.13, lon: -106.35, tier: 1, lookalikes: ['PE', 'AT', 'CH'], fact: 'Canada has more lakes than the rest of the world combined.' },
  { code: 'MX', numericId: '484', name: 'Mexico', region: 'Americas', capital: 'Mexico City', capitalAliases: ['cdmx', 'ciudad de mexico', 'mexico'], capitalLat: 19.43, capitalLon: -99.13, neighbors: ['United States', 'Guatemala'], lat: 23.63, lon: -102.55, tier: 1, lookalikes: ['IT', 'IE', 'PE'], fact: 'Chocolate, chili peppers, and popcorn were all domesticated in Mexico.' },
  { code: 'BR', numericId: '076', name: 'Brazil', region: 'Americas', capital: 'Brasília', capitalAliases: ['brasilia'], capitalLat: -15.79, capitalLon: -47.88, neighbors: ['Argentina', 'Colombia', 'Peru', 'Venezuela'], lat: -14.24, lon: -51.93, tier: 1, lookalikes: ['JM', 'AR', 'PT'], fact: 'Brazil’s flag depicts the exact night sky over Rio in 1889.' },
  { code: 'AR', numericId: '032', name: 'Argentina', region: 'Americas', capital: 'Buenos Aires', capitalLat: -34.6, capitalLon: -58.38, neighbors: ['Chile', 'Brazil', 'Uruguay', 'Bolivia'], lat: -38.42, lon: -63.62, tier: 1, lookalikes: ['UY', 'GT', 'HN'], fact: 'Argentina’s name comes from the Latin word for silver, argentum.' },
  { code: 'CL', numericId: '152', name: 'Chile', region: 'Americas', capital: 'Santiago', capitalLat: -33.45, capitalLon: -70.67, neighbors: ['Argentina', 'Peru', 'Bolivia'], lat: -35.68, lon: -71.54, tier: 1, lookalikes: ['CU', 'PR', 'US'], fact: 'Chile stretches over 4,300 km north to south while averaging only 177 km wide.' },
  { code: 'CO', numericId: '170', name: 'Colombia', region: 'Americas', capital: 'Bogotá', capitalAliases: ['bogota'], capitalLat: 4.71, capitalLon: -74.07, neighbors: ['Venezuela', 'Ecuador', 'Peru', 'Panama'], lat: 4.57, lon: -74.3, tier: 2, lookalikes: ['EC', 'VE', 'RO'], fact: 'Colombia has more bird species than any other country.' },
  { code: 'PE', numericId: '604', name: 'Peru', region: 'Americas', capital: 'Lima', capitalLat: -12.05, capitalLon: -77.04, neighbors: ['Ecuador', 'Colombia', 'Brazil', 'Chile'], lat: -9.19, lon: -75.02, tier: 1, lookalikes: ['CA', 'AT', 'MX'], fact: 'Peru grows over 3,000 varieties of potatoes.' },
  { code: 'EC', numericId: '218', name: 'Ecuador', region: 'Americas', capital: 'Quito', capitalLat: -0.18, capitalLon: -78.47, neighbors: ['Colombia', 'Peru'], lat: -1.83, lon: -78.18, tier: 2, lookalikes: ['CO', 'VE'], fact: 'Ecuador is named after the equator, which passes right through it.' },
  { code: 'VE', numericId: '862', name: 'Venezuela', region: 'Americas', capital: 'Caracas', capitalLat: 10.48, capitalLon: -66.9, neighbors: ['Colombia', 'Brazil', 'Guyana'], lat: 6.42, lon: -66.59, tier: 2, lookalikes: ['CO', 'EC'], fact: 'Angel Falls in Venezuela is the world’s tallest uninterrupted waterfall.' },
  { code: 'UY', numericId: '858', name: 'Uruguay', region: 'Americas', capital: 'Montevideo', capitalLat: -34.9, capitalLon: -56.16, neighbors: ['Argentina', 'Brazil'], lat: -32.52, lon: -55.77, tier: 2, lookalikes: ['AR', 'GR', 'GT'], fact: 'Uruguay hosted and won the very first FIFA World Cup in 1930.' },
  { code: 'PY', numericId: '600', name: 'Paraguay', region: 'Americas', capital: 'Asunción', capitalAliases: ['asuncion'], capitalLat: -25.26, capitalLon: -57.58, neighbors: ['Argentina', 'Brazil', 'Bolivia'], lat: -23.44, lon: -58.44, tier: 3, lookalikes: ['NL', 'HR', 'LU'], fact: 'Paraguay’s flag has a different emblem on its front and back.' },
  { code: 'BO', numericId: '068', name: 'Bolivia', region: 'Americas', capital: 'Sucre', commonCapital: 'La Paz / Sucre', capitalAliases: ['la paz', 'sucre'], capitalLat: -16.5, capitalLon: -68.15, neighbors: ['Peru', 'Chile', 'Argentina', 'Brazil'], lat: -16.29, lon: -63.59, tier: 3, lookalikes: ['GH', 'LT', 'GN'], fact: 'Bolivia’s Salar de Uyuni is the world’s largest salt flat.' },
  { code: 'CU', numericId: '192', name: 'Cuba', region: 'Americas', capital: 'Havana', capitalAliases: ['la habana'], capitalLat: 23.11, capitalLon: -82.37, lat: 21.52, lon: -77.78, tier: 1, lookalikes: ['CL', 'US', 'PA'], fact: 'Cuba’s bee hummingbird is the smallest bird on Earth.' },
  { code: 'JM', numericId: '388', name: 'Jamaica', region: 'Americas', capital: 'Kingston', capitalLat: 17.97, capitalLon: -76.79, lat: 18.11, lon: -77.3, tier: 1, lookalikes: ['BR', 'TZ', 'GY'], fact: 'Jamaica’s is the only national flag with no red, white, or blue.' },
  { code: 'PA', numericId: '591', name: 'Panama', region: 'Americas', capital: 'Panama City', capitalAliases: ['panama'], capitalLat: 8.98, capitalLon: -79.52, neighbors: ['Costa Rica', 'Colombia'], lat: 8.54, lon: -80.78, tier: 2, lookalikes: ['CU', 'DO', 'CR'], fact: 'You can watch the sun rise over the Pacific and set over the Atlantic in Panama.' },
  { code: 'CR', numericId: '188', name: 'Costa Rica', region: 'Americas', capital: 'San José', capitalAliases: ['san jose'], capitalLat: 9.93, capitalLon: -84.09, neighbors: ['Nicaragua', 'Panama'], lat: 9.75, lon: -83.75, tier: 2, lookalikes: ['TH', 'PA', 'NL'], fact: 'Flip Costa Rica’s stripes inside out and you get Thailand.' },
  { code: 'GT', numericId: '320', name: 'Guatemala', region: 'Americas', capital: 'Guatemala City', capitalAliases: ['guatemala'], capitalLat: 14.63, capitalLon: -90.51, neighbors: ['Mexico', 'Honduras', 'El Salvador'], lat: 15.78, lon: -90.23, tier: 3, lookalikes: ['AR', 'HN', 'UY'], fact: 'Instant coffee was invented in Guatemala in 1906.' },
  { code: 'HN', numericId: '340', name: 'Honduras', region: 'Americas', capital: 'Tegucigalpa', capitalLat: 14.07, capitalLon: -87.19, neighbors: ['Guatemala', 'Nicaragua', 'El Salvador'], lat: 15.2, lon: -86.24, tier: 3, lookalikes: ['AR', 'GT', 'NI'], fact: 'Honduras is famous for its lightning storms and Mesoamerican ruins.' },
  { code: 'NI', numericId: '558', name: 'Nicaragua', region: 'Americas', capital: 'Managua', capitalLat: 12.11, capitalLon: -86.24, neighbors: ['Honduras', 'Costa Rica'], lat: 12.87, lon: -85.21, tier: 3, lookalikes: ['HN', 'SV', 'GT'], fact: 'Nicaragua’s flag uses purple — one of the rarest colors on any national flag.' },
  { code: 'SV', numericId: '222', name: 'El Salvador', region: 'Americas', capital: 'San Salvador', capitalLat: 13.69, capitalLon: -89.22, neighbors: ['Guatemala', 'Honduras'], lat: 13.79, lon: -88.9, tier: 3, lookalikes: ['NI', 'HN', 'GT'], fact: 'El Salvador is known as the Land of Volcanoes.' },
  { code: 'DO', numericId: '214', name: 'Dominican Republic', region: 'Americas', capital: 'Santo Domingo', capitalLat: 18.49, capitalLon: -69.93, neighbors: ['Haiti'], lat: 18.74, lon: -70.16, tier: 2, lookalikes: ['PA', 'HT', 'CU'], fact: 'Santo Domingo is home to the oldest cathedral in the Americas.' },
  { code: 'HT', numericId: '332', name: 'Haiti', region: 'Americas', capital: 'Port-au-Prince', capitalLat: 18.59, capitalLon: -72.31, neighbors: ['Dominican Republic'], lat: 18.97, lon: -72.29, tier: 3, lookalikes: ['LI', 'DO', 'CU'], fact: 'Haiti was the first independent nation in Latin America and the Caribbean.' },
  { code: 'GY', numericId: '328', name: 'Guyana', region: 'Americas', capital: 'Georgetown', capitalLat: 6.8, capitalLon: -58.16, neighbors: ['Venezuela', 'Brazil'], lat: 4.86, lon: -58.93, tier: 3, lookalikes: ['JM', 'SR', 'ZA'], fact: 'Guyana is the only English-speaking country in South America.' },

  // ── Asia (30) ──
  { code: 'JP', numericId: '392', name: 'Japan', region: 'Asia', capital: 'Tokyo', capitalLat: 35.68, capitalLon: 139.65, lat: 36.2, lon: 138.25, tier: 1, lookalikes: ['BD', 'KR', 'PW'], fact: 'Japan has over 4 million vending machines across the country.' },
  { code: 'KR', numericId: '410', name: 'South Korea', aliases: ['korea', 'republic of korea'], region: 'Asia', capital: 'Seoul', capitalLat: 37.57, capitalLon: 126.98, lat: 35.91, lon: 127.77, tier: 1, lookalikes: ['JP', 'KP', 'MN'], fact: 'The four trigrams on South Korea’s flag represent sky, water, fire, and earth.' },
  { code: 'CN', numericId: '156', name: 'China', region: 'Asia', capital: 'Beijing', capitalAliases: ['peking'], capitalLat: 39.9, capitalLon: 116.41, neighbors: ['Russia', 'Mongolia', 'India', 'Vietnam'], lat: 35.86, lon: 104.2, tier: 1, lookalikes: ['VN', 'TR', 'SG'], fact: 'Despite spanning five geographic zones, China uses a single official time zone.' },
  { code: 'IN', numericId: '356', name: 'India', region: 'Asia', capital: 'New Delhi', capitalAliases: ['delhi'], capitalLat: 28.61, capitalLon: 77.21, neighbors: ['Pakistan', 'China', 'Nepal', 'Bangladesh'], lat: 20.59, lon: 78.96, tier: 1, lookalikes: ['NE', 'IE', 'HU'], fact: 'India’s wheel in the center has 24 spokes for the hours of the day.' },
  { code: 'ID', numericId: '360', name: 'Indonesia', region: 'Asia', capital: 'Jakarta', capitalLat: -6.21, capitalLon: 106.85, neighbors: ['Malaysia', 'Papua New Guinea'], lat: -0.79, lon: 113.92, tier: 1, lookalikes: ['MC', 'PL', 'SG'], fact: 'Indonesia is made of more than 17,000 islands.' },
  { code: 'TH', numericId: '764', name: 'Thailand', region: 'Asia', capital: 'Bangkok', capitalLat: 13.76, capitalLon: 100.5, neighbors: ['Malaysia'], lat: 15.87, lon: 100.99, tier: 1, lookalikes: ['CR', 'LA', 'KH'], fact: 'Thailand is the only Southeast Asian country never colonized by a European power.' },
  { code: 'VN', numericId: '704', name: 'Vietnam', region: 'Asia', capital: 'Hanoi', capitalLat: 21.03, capitalLon: 105.83, neighbors: ['China'], lat: 14.06, lon: 108.28, tier: 1, lookalikes: ['CN', 'MA', 'TR'], fact: 'Vietnam is the world’s second-largest exporter of coffee.' },
  { code: 'PH', numericId: '608', name: 'Philippines', region: 'Asia', capital: 'Manila', capitalLat: 14.6, capitalLon: 120.98, lat: 12.88, lon: 121.77, tier: 2, lookalikes: ['CZ', 'CU', 'MY'], fact: 'The Philippines flies its flag upside down (red on top) only in times of war.' },
  { code: 'MY', numericId: '458', name: 'Malaysia', region: 'Asia', capital: 'Kuala Lumpur', capitalLat: 3.14, capitalLon: 101.69, neighbors: ['Thailand', 'Indonesia'], lat: 4.21, lon: 101.98, tier: 2, lookalikes: ['US', 'LR', 'SG'], fact: 'Malaysia’s 14 stripes represent its 13 states and federal territories.' },
  { code: 'SG', numericId: '702', name: 'Singapore', region: 'Asia', capital: 'Singapore', capitalLat: 1.35, capitalLon: 103.82, lat: 1.35, lon: 103.82, tier: 1, lookalikes: ['ID', 'MC', 'PL'], fact: 'Singapore is one of only three surviving city-states in the world.' },
  { code: 'PK', numericId: '586', name: 'Pakistan', region: 'Asia', capital: 'Islamabad', capitalLat: 33.68, capitalLon: 73.05, neighbors: ['India', 'Iran', 'China'], lat: 30.38, lon: 69.35, tier: 2, lookalikes: ['TR', 'DZ', 'MR'], fact: 'Pakistan is home to K2, the second-highest mountain on Earth.' },
  { code: 'BD', numericId: '050', name: 'Bangladesh', region: 'Asia', capital: 'Dhaka', capitalLat: 23.81, capitalLon: 90.41, neighbors: ['India'], lat: 23.68, lon: 90.36, tier: 2, lookalikes: ['JP', 'PW', 'PK'], fact: 'The red disc on Bangladesh’s flag is slightly off-center so it looks centered while waving.' },
  { code: 'LK', numericId: '144', name: 'Sri Lanka', region: 'Asia', capital: 'Sri Jayawardenepura Kotte', commonCapital: 'Colombo', capitalAliases: ['colombo', 'kotte', 'sri jayawardenepura kotte'], capitalLat: 6.93, capitalLon: 79.86, lat: 7.87, lon: 80.77, tier: 2, lookalikes: ['BT', 'IN', 'NP'], fact: 'Sri Lanka’s flag features a golden lion holding a ceremonial sword.' },
  { code: 'NP', numericId: '524', name: 'Nepal', region: 'Asia', capital: 'Kathmandu', capitalLat: 27.72, capitalLon: 85.32, neighbors: ['India', 'China'], lat: 28.39, lon: 84.12, tier: 1, lookalikes: ['CH', 'BT', 'IN'], fact: 'Nepal has the only non-rectangular national flag on Earth.' },
  { code: 'BT', numericId: '064', name: 'Bhutan', region: 'Asia', capital: 'Thimphu', capitalLat: 27.47, capitalLon: 89.64, neighbors: ['India', 'China'], lat: 27.51, lon: 90.43, tier: 3, lookalikes: ['LK', 'NP', 'CN'], fact: 'Bhutan measures progress by Gross National Happiness.' },
  { code: 'TR', numericId: '792', name: 'Turkey', aliases: ['turkiye', 'türkiye'], region: 'Asia', capital: 'Ankara', capitalLat: 39.93, capitalLon: 32.86, neighbors: ['Greece', 'Bulgaria', 'Georgia', 'Armenia'], lat: 38.96, lon: 35.24, tier: 1, lookalikes: ['TN', 'CN', 'PK'], fact: 'Istanbul is the only major city spanning two continents.' },
  { code: 'SA', numericId: '682', name: 'Saudi Arabia', region: 'Asia', capital: 'Riyadh', capitalLat: 24.71, capitalLon: 46.68, neighbors: ['Jordan', 'Kuwait', 'Qatar', 'United Arab Emirates'], lat: 23.89, lon: 45.08, tier: 1, lookalikes: ['PK', 'DZ', 'AE'], fact: 'Saudi Arabia’s flag is never flown at half-mast because of its sacred inscription.' },
  { code: 'AE', numericId: '784', name: 'United Arab Emirates', aliases: ['uae'], region: 'Asia', capital: 'Abu Dhabi', capitalLat: 24.45, capitalLon: 54.38, neighbors: ['Saudi Arabia'], lat: 23.42, lon: 53.85, tier: 2, lookalikes: ['JO', 'KW', 'PS', 'SD'], fact: 'The UAE is a federation of seven emirates.' },
  { code: 'QA', numericId: '634', name: 'Qatar', region: 'Asia', capital: 'Doha', capitalLat: 25.29, capitalLon: 51.53, neighbors: ['Saudi Arabia'], lat: 25.35, lon: 51.18, tier: 2, lookalikes: ['BH', 'AE', 'KW'], fact: 'Qatar’s maroon serrated edge has exactly 9 white points.' },
  { code: 'BH', numericId: '048', name: 'Bahrain', region: 'Asia', capital: 'Manama', capitalLat: 26.23, capitalLon: 50.59, lat: 26.07, lon: 50.56, tier: 3, lookalikes: ['QA', 'AE', 'KW'], fact: 'Bahrain’s red serrated edge has 5 points — fewer than Qatar’s 9.' },
  { code: 'KW', numericId: '414', name: 'Kuwait', region: 'Asia', capital: 'Kuwait City', capitalAliases: ['kuwait'], capitalLat: 29.38, capitalLon: 47.98, neighbors: ['Saudi Arabia'], lat: 29.31, lon: 47.48, tier: 3, lookalikes: ['AE', 'JO', 'PS', 'SD'], fact: 'Kuwait has no natural rivers or lakes.' },
  { code: 'JO', numericId: '400', name: 'Jordan', region: 'Asia', capital: 'Amman', capitalLat: 31.95, capitalLon: 35.93, neighbors: ['Israel', 'Saudi Arabia'], lat: 30.59, lon: 36.24, tier: 2, lookalikes: ['PS', 'AE', 'KW', 'SD'], fact: 'Jordan’s ancient rose city of Petra was carved straight into sandstone cliffs.' },
  { code: 'IL', numericId: '376', name: 'Israel', region: 'Asia', capital: 'Jerusalem', capitalLat: 31.77, capitalLon: 35.21, neighbors: ['Jordan', 'Egypt'], lat: 31.05, lon: 34.85, tier: 1, lookalikes: ['GR', 'FI', 'AR'], fact: 'The Dead Sea sits at the lowest land elevation on Earth.' },
  { code: 'IR', numericId: '364', name: 'Iran', region: 'Asia', capital: 'Tehran', capitalLat: 35.69, capitalLon: 51.39, neighbors: ['Turkey', 'Pakistan', 'Armenia', 'Azerbaijan'], lat: 32.43, lon: 53.69, tier: 2, lookalikes: ['HU', 'IT', 'BG'], fact: 'Iran’s saffron production accounts for roughly 90% of the world’s supply.' },
  { code: 'KZ', numericId: '398', name: 'Kazakhstan', region: 'Asia', capital: 'Astana', capitalAliases: ['nur sultan'], capitalLat: 51.17, capitalLon: 71.47, neighbors: ['Russia', 'China', 'Uzbekistan'], lat: 48.02, lon: 66.92, tier: 2, lookalikes: ['UA', 'MN', 'UZ'], fact: 'Kazakhstan is the largest landlocked country in the world.' },
  { code: 'MN', numericId: '496', name: 'Mongolia', region: 'Asia', capital: 'Ulaanbaatar', capitalAliases: ['ulan bator'], capitalLat: 47.89, capitalLon: 106.91, neighbors: ['Russia', 'China'], lat: 46.86, lon: 103.85, tier: 2, lookalikes: ['KZ', 'RO', 'KR'], fact: 'Mongolia is the most sparsely populated sovereign nation on Earth.' },
  { code: 'UZ', numericId: '860', name: 'Uzbekistan', region: 'Asia', capital: 'Tashkent', capitalLat: 41.3, capitalLon: 69.24, neighbors: ['Kazakhstan'], lat: 41.38, lon: 64.59, tier: 3, lookalikes: ['KZ', 'AZ', 'TR'], fact: 'Uzbekistan is one of only two doubly landlocked countries in the world.' },
  { code: 'GE', numericId: '268', name: 'Georgia', region: 'Asia', capital: 'Tbilisi', capitalLat: 41.72, capitalLon: 44.83, neighbors: ['Russia', 'Turkey', 'Armenia', 'Azerbaijan'], lat: 42.32, lon: 43.36, tier: 3, lookalikes: ['GB', 'CH', 'DK'], fact: 'Georgia is widely considered the birthplace of winemaking, dating back 8,000 years.' },
  { code: 'AM', numericId: '051', name: 'Armenia', region: 'Asia', capital: 'Yerevan', capitalLat: 40.18, capitalLon: 44.51, neighbors: ['Georgia', 'Turkey', 'Iran', 'Azerbaijan'], lat: 40.07, lon: 45.04, tier: 3, lookalikes: ['CO', 'RO', 'RU'], fact: 'Armenia made chess a mandatory subject in elementary schools.' },
  { code: 'AZ', numericId: '031', name: 'Azerbaijan', region: 'Asia', capital: 'Baku', capitalLat: 40.41, capitalLon: 49.87, neighbors: ['Russia', 'Georgia', 'Armenia', 'Iran'], lat: 40.14, lon: 47.58, tier: 3, lookalikes: ['UZ', 'TR', 'KZ'], fact: 'Azerbaijan has more mud volcanoes than any other country.' },

  // ── Africa (24) ──
  { code: 'EG', numericId: '818', name: 'Egypt', region: 'Africa', capital: 'Cairo', capitalLat: 30.04, capitalLon: 31.24, neighbors: ['Libya', 'Sudan', 'Israel'], lat: 26.82, lon: 30.8, tier: 1, lookalikes: ['IQ', 'SY', 'YE', 'SD'], fact: 'The Great Pyramid of Giza stood as Earth’s tallest structure for 3,800 years.' },
  { code: 'ZA', numericId: '710', name: 'South Africa', region: 'Africa', capital: 'Pretoria', commonCapital: 'Pretoria / Cape Town', capitalAliases: ['cape town', 'pretoria', 'bloemfontein'], capitalLat: -25.75, capitalLon: 28.23, neighbors: ['Namibia', 'Botswana'], lat: -30.56, lon: 22.94, tier: 1, lookalikes: ['JM', 'KE', 'GY'], fact: 'South Africa has three capital cities: Pretoria, Cape Town, and Bloemfontein.' },
  { code: 'KE', numericId: '404', name: 'Kenya', region: 'Africa', capital: 'Nairobi', capitalLat: -1.29, capitalLon: 36.82, neighbors: ['Tanzania', 'Uganda', 'Ethiopia'], lat: -0.02, lon: 37.91, tier: 2, lookalikes: ['ZA', 'UG', 'TZ'], fact: 'Nairobi is the only capital with a major national wildlife park inside city limits.' },
  { code: 'NG', numericId: '566', name: 'Nigeria', region: 'Africa', capital: 'Abuja', capitalLat: 9.08, capitalLon: 7.4, neighbors: ['Cameroon', 'Chad'], lat: 9.08, lon: 8.68, tier: 1, lookalikes: ['PK', 'IE', 'SN'], fact: 'Nigeria is home to over 500 spoken languages.' },
  { code: 'MA', numericId: '504', name: 'Morocco', region: 'Africa', capital: 'Rabat', capitalLat: 34.02, capitalLon: -6.84, neighbors: ['Algeria'], lat: 31.79, lon: -7.09, tier: 1, lookalikes: ['VN', 'TN', 'TR'], fact: 'The University of al-Qarawiyyin in Fez is the oldest continuously operating university.' },
  { code: 'TN', numericId: '788', name: 'Tunisia', region: 'Africa', capital: 'Tunis', capitalLat: 36.81, capitalLon: 10.18, neighbors: ['Algeria', 'Libya'], lat: 33.89, lon: 9.54, tier: 2, lookalikes: ['TR', 'MA', 'DZ'], fact: 'Tunisia’s white-and-red crescent echoes Turkey’s flag.' },
  { code: 'DZ', numericId: '012', name: 'Algeria', region: 'Africa', capital: 'Algiers', capitalAliases: ['alger'], capitalLat: 36.75, capitalLon: 3.06, neighbors: ['Morocco', 'Tunisia', 'Libya', 'Mali'], lat: 28.03, lon: 1.66, tier: 2, lookalikes: ['PK', 'TN', 'MR'], fact: 'Algeria is the largest country in Africa by land area.' },
  { code: 'ET', numericId: '231', name: 'Ethiopia', region: 'Africa', capital: 'Addis Ababa', capitalLat: 8.98, capitalLon: 38.76, neighbors: ['Kenya', 'Sudan'], lat: 9.15, lon: 40.49, tier: 2, lookalikes: ['GH', 'CM', 'BO'], fact: 'Ethiopia follows a 13-month calendar about seven years behind the Gregorian one.' },
  { code: 'GH', numericId: '288', name: 'Ghana', region: 'Africa', capital: 'Accra', capitalLat: 5.6, capitalLon: -0.19, neighbors: ['Côte d’Ivoire'], lat: 7.95, lon: -1.02, tier: 2, lookalikes: ['ET', 'BO', 'CM', 'SN'], fact: 'Ghana’s Lake Volta is one of the largest artificial reservoirs by surface area.' },
  { code: 'SN', numericId: '686', name: 'Senegal', region: 'Africa', capital: 'Dakar', capitalLat: 14.72, capitalLon: -17.47, neighbors: ['Mali', 'Guinea'], lat: 14.5, lon: -14.45, tier: 3, lookalikes: ['ML', 'CM', 'GN', 'GH'], fact: 'Senegal’s flag is Mali’s tricolor with one green star in the center.' },
  { code: 'ML', numericId: '466', name: 'Mali', region: 'Africa', capital: 'Bamako', capitalLat: 12.64, capitalLon: -8.0, neighbors: ['Algeria', 'Senegal', 'Guinea', 'Côte d’Ivoire'], lat: 17.57, lon: -4.0, tier: 3, lookalikes: ['SN', 'GN', 'CM', 'RO'], fact: 'Flip Mali’s stripes horizontally and you get Guinea.' },
  { code: 'GN', numericId: '324', name: 'Guinea', region: 'Africa', capital: 'Conakry', capitalLat: 9.64, capitalLon: -13.58, neighbors: ['Senegal', 'Mali', 'Côte d’Ivoire'], lat: 9.95, lon: -9.7, tier: 3, lookalikes: ['ML', 'SN', 'CM'], fact: 'Guinea shares its red-gold-green palette with several West African neighbors.' },
  { code: 'CM', numericId: '120', name: 'Cameroon', region: 'Africa', capital: 'Yaoundé', capitalAliases: ['yaounde'], capitalLat: 3.85, capitalLon: 11.5, neighbors: ['Nigeria', 'Chad'], lat: 7.37, lon: 12.35, tier: 3, lookalikes: ['SN', 'ML', 'GN', 'GH'], fact: 'Cameroon is nicknamed “Africa in Miniature” for its diverse geography.' },
  { code: 'CI', numericId: '384', name: 'Côte d’Ivoire', aliases: ['ivory coast', 'cote d ivoire', 'cote divoire'], region: 'Africa', capital: 'Yamoussoukro', commonCapital: 'Yamoussoukro / Abidjan', capitalAliases: ['yamoussoukro', 'abidjan'], capitalLat: 6.83, capitalLon: -5.29, neighbors: ['Ghana', 'Mali', 'Guinea'], lat: 7.54, lon: -5.55, tier: 2, lookalikes: ['IE', 'IT', 'FR'], fact: 'Côte d’Ivoire is the mirror image of Ireland’s tricolor.' },
  { code: 'TD', numericId: '148', name: 'Chad', region: 'Africa', capital: 'N’Djamena', capitalAliases: ['ndjamena'], capitalLat: 12.13, capitalLon: 15.05, neighbors: ['Libya', 'Sudan', 'Cameroon', 'Nigeria'], lat: 15.45, lon: 18.73, tier: 3, lookalikes: ['RO', 'BE', 'ML'], fact: 'Chad’s blue stripe is just slightly darker than Romania’s.' },
  { code: 'TZ', numericId: '834', name: 'Tanzania', region: 'Africa', capital: 'Dodoma', commonCapital: 'Dodoma / Dar es Salaam', capitalAliases: ['dodoma', 'dar es salaam'], capitalLat: -6.16, capitalLon: 35.75, neighbors: ['Kenya', 'Uganda', 'Rwanda', 'DR Congo'], lat: -6.37, lon: 34.89, tier: 2, lookalikes: ['JM', 'NA', 'CD'], fact: 'Mount Kilimanjaro in Tanzania is Africa’s highest peak.' },
  { code: 'UG', numericId: '800', name: 'Uganda', region: 'Africa', capital: 'Kampala', capitalLat: 0.35, capitalLon: 32.58, neighbors: ['Kenya', 'Tanzania', 'Rwanda', 'DR Congo'], lat: 1.37, lon: 32.29, tier: 3, lookalikes: ['KE', 'DE', 'BE'], fact: 'The grey crowned crane on Uganda’s flag stands on one lifted leg.' },
  { code: 'RW', numericId: '646', name: 'Rwanda', region: 'Africa', capital: 'Kigali', capitalLat: -1.94, capitalLon: 30.06, neighbors: ['Uganda', 'Tanzania', 'DR Congo'], lat: -1.94, lon: 29.87, tier: 3, lookalikes: ['UA', 'TZ', 'GA'], fact: 'Rwanda hosts a nationwide monthly community cleanup day called Umuganda.' },
  { code: 'NA', numericId: '516', name: 'Namibia', region: 'Africa', capital: 'Windhoek', capitalLat: -22.56, capitalLon: 17.07, neighbors: ['South Africa', 'Botswana'], lat: -22.96, lon: 18.49, tier: 3, lookalikes: ['TZ', 'ZA', 'CD'], fact: 'The Namib Desert is considered the oldest desert on Earth.' },
  { code: 'BW', numericId: '072', name: 'Botswana', region: 'Africa', capital: 'Gaborone', capitalLat: -24.63, capitalLon: 25.92, neighbors: ['South Africa', 'Namibia'], lat: -22.33, lon: 24.68, tier: 3, lookalikes: ['EE', 'FI', 'AR'], fact: 'Botswana’s sky-blue flag honors rain — its currency is called the pula (“rain”).' },
  { code: 'MG', numericId: '450', name: 'Madagascar', region: 'Africa', capital: 'Antananarivo', capitalLat: -18.88, capitalLon: 47.51, lat: -18.77, lon: 46.87, tier: 2, lookalikes: ['ID', 'PL', 'BY'], fact: 'Roughly 90% of Madagascar’s wildlife exists nowhere else on Earth.' },
  { code: 'SD', numericId: '729', name: 'Sudan', region: 'Africa', capital: 'Khartoum', capitalLat: 15.5, capitalLon: 32.56, neighbors: ['Egypt', 'Ethiopia', 'Chad', 'Libya'], lat: 12.86, lon: 30.22, tier: 3, lookalikes: ['JO', 'KW', 'AE', 'PS'], fact: 'Sudan has more ancient pyramids than Egypt.' },
  { code: 'LY', numericId: '434', name: 'Libya', region: 'Africa', capital: 'Tripoli', capitalLat: 32.89, capitalLon: 13.19, neighbors: ['Tunisia', 'Algeria', 'Egypt', 'Chad'], lat: 26.34, lon: 17.23, tier: 3, lookalikes: ['DZ', 'TN', 'EG'], fact: 'From 1977 to 2011, Libya’s flag was just a solid green rectangle.' },
  { code: 'CD', numericId: '180', name: 'DR Congo', aliases: ['democratic republic of the congo', 'drc', 'congo'], region: 'Africa', capital: 'Kinshasa', capitalLat: -4.44, capitalLon: 15.27, neighbors: ['Uganda', 'Rwanda', 'Tanzania'], lat: -4.04, lon: 21.76, tier: 3, lookalikes: ['TZ', 'NA', 'AO'], fact: 'The Congo River is the deepest recorded river in the world.' },

  // ── Oceania (8) ──
  { code: 'AU', numericId: '036', name: 'Australia', region: 'Oceania', capital: 'Canberra', capitalLat: -35.28, capitalLon: 149.13, lat: -25.27, lon: 133.78, tier: 1, lookalikes: ['NZ', 'GB', 'FJ'], fact: 'Australia’s Commonwealth Star has seven points — one for each state and the territories.' },
  { code: 'NZ', numericId: '554', name: 'New Zealand', aliases: ['aotearoa'], region: 'Oceania', capital: 'Wellington', capitalLat: -41.29, capitalLon: 174.78, lat: -40.9, lon: 174.89, tier: 1, lookalikes: ['AU', 'GB', 'FJ'], fact: 'New Zealand has four red stars with white borders — Australia has six white stars.' },
  { code: 'FJ', numericId: '242', name: 'Fiji', region: 'Oceania', capital: 'Suva', capitalLat: -18.14, capitalLon: 178.44, lat: -17.71, lon: 178.07, tier: 2, lookalikes: ['AU', 'NZ', 'TV'], fact: 'Fiji comprises more than 300 tropical islands in the South Pacific.' },
  { code: 'PG', numericId: '598', name: 'Papua New Guinea', aliases: ['png'], region: 'Oceania', capital: 'Port Moresby', capitalLat: -9.44, capitalLon: 147.18, neighbors: ['Indonesia'], lat: -6.31, lon: 143.96, tier: 3, lookalikes: ['FJ', 'WS', 'TO'], fact: 'Over 800 indigenous languages are spoken in Papua New Guinea.' },
  { code: 'WS', numericId: '882', name: 'Samoa', region: 'Oceania', capital: 'Apia', capitalLat: -13.85, capitalLon: -171.76, lat: -13.76, lon: -172.1, tier: 3, lookalikes: ['TO', 'NZ', 'AU'], fact: 'In 2011, Samoa skipped December 30 to jump across the International Date Line.' },
  { code: 'TO', numericId: '776', name: 'Tonga', region: 'Oceania', capital: 'Nukuʻalofa', capitalAliases: ['nukualofa'], capitalLat: -21.14, capitalLon: -175.2, lat: -21.18, lon: -175.2, tier: 3, lookalikes: ['CH', 'WS', 'DK'], fact: 'Tonga is the only sovereign monarchy in the Pacific Islands.' },
  { code: 'PW', numericId: '585', name: 'Palau', region: 'Oceania', capital: 'Ngerulmud', capitalLat: 7.5, capitalLon: 134.62, lat: 7.51, lon: 134.58, tier: 3, lookalikes: ['JP', 'BD', 'SE'], fact: 'Palau’s golden circle represents the full moon, not the sun.' },
  { code: 'SB', numericId: '090', name: 'Solomon Islands', region: 'Oceania', capital: 'Honiara', capitalLat: -9.43, capitalLon: 159.95, lat: -9.65, lon: 160.16, tier: 3, lookalikes: ['TZ', 'CD', 'FJ'], fact: 'The Solomon Islands chain spans almost 1,000 islands.' },
];

export const COUNTRY_BY_CODE = new Map<string, CountryEntry>(COUNTRIES.map((c) => [c.code, c]));
export const COUNTRY_BY_NUMERIC = new Map<string, CountryEntry>(COUNTRIES.map((c) => [c.numericId, c]));

export const TRICKY_TWIN_CODES: string[] = [
  'RO', 'TD', 'ID', 'MC', 'PL', 'IE', 'CI', 'AU', 'NZ', 'NO', 'IS', 'NL', 'LU',
  'SN', 'ML', 'GN', 'CM', 'JO', 'KW', 'AE', 'SD', 'SI', 'SK', 'RU', 'RS',
  'CO', 'EC', 'VE', 'TH', 'CR', 'QA', 'BH', 'JP', 'BD', 'PW',
];

/* ── Shared geo matching & distance helpers ───────────────────────────── */

export function normalizeGeoName(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/^the\s+/, '')
    .trim();
}

export function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 3) return Math.abs(m - n);
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

const EXACT_NAME_TO_CODE = new Map<string, string>();
for (const c of COUNTRIES) {
  EXACT_NAME_TO_CODE.set(normalizeGeoName(c.name), c.code);
  for (const a of c.aliases ?? []) {
    EXACT_NAME_TO_CODE.set(normalizeGeoName(a), c.code);
  }
}

export function matchesCountryName(input: string, country: CountryEntry): boolean {
  const norm = normalizeGeoName(input);
  if (!norm) return false;
  const exactOwner = EXACT_NAME_TO_CODE.get(norm);
  if (exactOwner) return exactOwner === country.code;

  const candidates = [country.name, ...(country.aliases ?? [])].map(normalizeGeoName);
  for (const cand of candidates) {
    if (norm === cand) return true;
    // Allow 1-char typo only on longer names when input does NOT exactly name another country.
    if (cand.length >= 6 && norm.length >= 5 && editDistance(norm, cand) <= 1) {
      return true;
    }
  }
  return false;
}

export function matchesCapitalName(input: string, country: CountryEntry): boolean {
  const norm = normalizeGeoName(input);
  if (!norm) return false;
  const rawList = [
    country.capital,
    ...(country.commonCapital ? country.commonCapital.split('/').map((s) => s.trim()) : []),
    ...(country.capitalAliases ?? []),
  ];
  const candidates = Array.from(new Set(rawList.map(normalizeGeoName).filter(Boolean)));
  for (const cand of candidates) {
    if (norm === cand) return true;
    if (cand.length >= 6 && norm.length >= 5 && editDistance(norm, cand) <= 1) {
      return true;
    }
  }
  return false;
}

export function searchCountries(query: string, limit = 8): CountryEntry[] {
  const q = normalizeGeoName(query);
  if (!q) return [];
  const prefix: CountryEntry[] = [];
  const substr: CountryEntry[] = [];
  for (const c of COUNTRIES) {
    const names = [c.name, ...(c.aliases ?? [])].map(normalizeGeoName);
    if (names.some((n) => n.startsWith(q))) prefix.push(c);
    else if (names.some((n) => n.includes(q))) substr.push(c);
  }
  return [...prefix, ...substr].slice(0, limit);
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const COMPASS_LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
const COMPASS_ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'] as const;

export function bearingCompass(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): { deg: number; label: (typeof COMPASS_LABELS)[number]; arrow: string } {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  const deg = Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
  const idx = Math.round(deg / 45) % 8;
  return { deg, label: COMPASS_LABELS[idx], arrow: COMPASS_ARROWS[idx] };
}

/* ── Flag Dash rules, deck & scoring ──────────────────────────────────── */

export function cleanFlagSetup(raw: unknown): FlagSetup {
  const o = raw && typeof raw === 'object' ? (raw as Partial<FlagSetup>) : {};
  const region: FlagRegionFilter = (FLAG_REGIONS as readonly string[]).includes(o.region ?? '')
    ? (o.region as FlagRegionFilter)
    : 'World';
  const inputMode: FlagInputMode = o.inputMode === 'type' ? 'type' : 'choices';
  const cnt = Math.round(Number(o.count ?? 10));
  const count = cnt === 5 || cnt === 15 ? cnt : 10;
  return { region, inputMode, count };
}

export function poolForFlagRegion(region: FlagRegionFilter): CountryEntry[] {
  if (region === 'World') return COUNTRIES;
  if (region === 'Tricky Twins') {
    const set = new Set(TRICKY_TWIN_CODES);
    return COUNTRIES.filter((c) => set.has(c.code));
  }
  return COUNTRIES.filter((c) => c.region === region);
}

function seededShuffle<T>(items: T[], r: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildFlagDeck(seed: string, region: FlagRegionFilter, count: number): CountryEntry[] {
  const pool = poolForFlagRegion(region);
  const r = rng(`flags:${seed}:${region}`);
  const tier1 = seededShuffle(pool.filter((c) => c.tier === 1), r);
  const tier2 = seededShuffle(pool.filter((c) => c.tier === 2), r);
  const tier3 = seededShuffle(pool.filter((c) => c.tier === 3), r);

  // Gently ramp difficulty: early cards favor Tier 1-2, later cards mix Tier 2-3.
  const ordered: CountryEntry[] = [];
  const take = (arr: CountryEntry[], n: number) => {
    for (let i = 0; i < n && arr.length; i++) ordered.push(arr.shift()!);
  };
  take(tier1, Math.ceil(count * 0.4));
  take(tier2, Math.ceil(count * 0.35));
  const rest = seededShuffle([...tier1, ...tier2, ...tier3], r);
  ordered.push(...rest);

  const unique = ordered.slice(0, Math.min(count, pool.length));
  return unique;
}

export function flagChoicesFor(target: CountryEntry, seed: string, index: number): CountryEntry[] {
  const r = rng(`flag-choices:${seed}:${index}:${target.code}`);
  const picked: CountryEntry[] = [target];
  const seen = new Set<string>([target.code]);

  // Prefer lookalikes first for fun, memorable rounds.
  const lookalikes = seededShuffle(
    (target.lookalikes ?? [])
      .map((code) => COUNTRY_BY_CODE.get(code))
      .filter((c): c is CountryEntry => Boolean(c && !seen.has(c.code))),
    r
  );
  for (const c of lookalikes) {
    if (picked.length >= 4) break;
    picked.push(c);
    seen.add(c.code);
  }

  // Fill remaining from the same region, then world.
  const sameRegion = seededShuffle(
    COUNTRIES.filter((c) => c.region === target.region && !seen.has(c.code)),
    r
  );
  for (const c of sameRegion) {
    if (picked.length >= 4) break;
    picked.push(c);
    seen.add(c.code);
  }

  const fallback = seededShuffle(
    COUNTRIES.filter((c) => !seen.has(c.code)),
    r
  );
  for (const c of fallback) {
    if (picked.length >= 4) break;
    picked.push(c);
    seen.add(c.code);
  }

  return seededShuffle(picked, r);
}

export function flagRoundPoints(
  correct: boolean,
  elapsedMs: number,
  streakBefore: number,
  hintUsed: boolean,
  inputMode: FlagInputMode
): number {
  if (!correct) return 0;
  const base = inputMode === 'type' ? 150 : 100;
  const clamped = Math.max(0, Math.min(10_000, elapsedMs));
  const speedBonus = Math.round(((10_000 - clamped) / 10_000) * 100);
  const streakBonus = Math.min(streakBefore, 5) * 20;
  const penalty = hintUsed ? 40 : 0;
  return Math.max(40, base + speedBonus + streakBonus - penalty);
}

export function botFlagRun(
  seed: string,
  setup: FlagSetup,
  level: BotLevel
): { score: number; correctCount: number; totalMs: number; steps: { at: number; code: string; correct: boolean; points: number }[] } {
  const deck = buildFlagDeck(seed, setup.region, setup.count);
  const r = rng(`flag-bot:${seed}:${level}`);
  const acc = level === 'easy' ? 0.52 : level === 'steady' ? 0.72 : 0.88;
  const minMs = level === 'easy' ? 4200 : level === 'steady' ? 2800 : 1600;
  const maxMs = level === 'easy' ? 8800 : level === 'steady' ? 6200 : 3900;

  let score = 0;
  let correctCount = 0;
  let streak = 0;
  let at = 0;
  const steps: { at: number; code: string; correct: boolean; points: number }[] = [];

  for (const c of deck) {
    const dt = Math.round(minMs + r() * (maxMs - minMs));
    at += dt;
    const tierPenalty = c.tier === 3 ? 0.14 : c.tier === 2 ? 0.05 : 0;
    const correct = r() < Math.max(0.25, acc - tierPenalty);
    const pts = flagRoundPoints(correct, dt, streak, false, setup.inputMode);
    if (correct) {
      streak += 1;
      correctCount += 1;
    } else {
      streak = 0;
    }
    score += pts;
    steps.push({ at, code: c.code, correct, points: pts });
  }

  return { score, correctCount, totalMs: at, steps };
}
