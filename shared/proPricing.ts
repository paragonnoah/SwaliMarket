const countries = (values: string) => new Set(values.split("|").map(value => value.trim().toLowerCase()));
const AFRICA = countries(`Algeria|Angola|Benin|Botswana|Burkina Faso|Burundi|Cabo Verde|Cameroon|Central African Republic|Chad|Comoros|Congo|Democratic Republic of the Congo|Djibouti|Egypt|Equatorial Guinea|Eritrea|Eswatini|Ethiopia|Gabon|Gambia|Ghana|Guinea|Guinea-Bissau|Ivory Coast|Kenya|Lesotho|Liberia|Libya|Madagascar|Malawi|Mali|Mauritania|Mauritius|Morocco|Mozambique|Namibia|Niger|Nigeria|Rwanda|Sao Tome and Principe|Senegal|Seychelles|Sierra Leone|Somalia|South Africa|South Sudan|Sudan|Tanzania|Togo|Tunisia|Uganda|Zambia|Zimbabwe`);
const ASIA = countries(`Afghanistan|Armenia|Azerbaijan|Bahrain|Bangladesh|Bhutan|Brunei|Cambodia|China|Cyprus|Georgia|India|Indonesia|Iran|Iraq|Israel|Japan|Jordan|Kazakhstan|Kuwait|Kyrgyzstan|Laos|Lebanon|Malaysia|Maldives|Mongolia|Myanmar|Nepal|North Korea|Oman|Pakistan|Palestine|Philippines|Qatar|Saudi Arabia|Singapore|South Korea|Sri Lanka|Syria|Taiwan|Tajikistan|Thailand|Timor-Leste|Turkey|Turkmenistan|United Arab Emirates|Uzbekistan|Vietnam|Yemen`);
const EUROPE = countries(`Albania|Andorra|Austria|Belarus|Belgium|Bosnia and Herzegovina|Bulgaria|Croatia|Czech Republic|Denmark|Estonia|Finland|France|Germany|Greece|Hungary|Iceland|Ireland|Italy|Kosovo|Latvia|Liechtenstein|Lithuania|Luxembourg|Malta|Moldova|Monaco|Montenegro|Netherlands|North Macedonia|Norway|Poland|Portugal|Romania|Russia|San Marino|Serbia|Slovakia|Slovenia|Spain|Sweden|Switzerland|Ukraine|United Kingdom|Vatican City`);
const NORTH_AMERICA = countries(`Antigua and Barbuda|Bahamas|Barbados|Belize|Canada|Costa Rica|Cuba|Dominica|Dominican Republic|El Salvador|Grenada|Guatemala|Haiti|Honduras|Jamaica|Mexico|Nicaragua|Panama|Saint Kitts and Nevis|Saint Lucia|Saint Vincent and the Grenadines|Trinidad and Tobago|United States|America`);
const SOUTH_AMERICA = countries(`Argentina|Bolivia|Brazil|Chile|Colombia|Ecuador|Guyana|Paraguay|Peru|Suriname|Uruguay|Venezuela`);
const OCEANIA = countries(`Australia|Fiji|Kiribati|Marshall Islands|Micronesia|Nauru|New Zealand|Palau|Papua New Guinea|Samoa|Solomon Islands|Tonga|Tuvalu|Vanuatu`);

export type ProPricingRegion = "Africa" | "North America" | "Europe" | "Australia and Oceania" | "South America" | "Asia";
export function getProPricingRegion(country?: string | null): ProPricingRegion {
  const normalized = (country || "").trim().toLowerCase();
  if (AFRICA.has(normalized)) return "Africa";
  if (NORTH_AMERICA.has(normalized)) return "North America";
  if (EUROPE.has(normalized)) return "Europe";
  if (OCEANIA.has(normalized)) return "Australia and Oceania";
  if (SOUTH_AMERICA.has(normalized)) return "South America";
  if (ASIA.has(normalized)) return "Asia";
  // Legacy profiles without a country keep the historical Africa rate.
  return "Africa";
}

export function getProActivationFeeUsd(country?: string | null): number {
  const region = getProPricingRegion(country);
  if (region === "Africa") return 1;
  if (region === "North America" || region === "Europe" || region === "Australia and Oceania") return 10;
  return 2;
}

export function getProActivationFeeKes(country?: string | null): number {
  return Math.round(getProActivationFeeUsd(country) * 130);
}
