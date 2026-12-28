export function pooledNeonConnectionString(connectionString,label="Neon") {
  if(typeof connectionString!=="string"||!connectionString.trim()) {
    throw new Error(label+" database connection is not configured.");
  }
  let parsed;
  try { parsed=new URL(connectionString); }
  catch { throw new Error(label+" database connection URL is invalid."); }
  if(!["postgres:","postgresql:"].includes(parsed.protocol)) {
    throw new Error(label+" database connection must use PostgreSQL.");
  }
  const labels=parsed.hostname.split(".");
  if(!labels[0]?.startsWith("ep-")) {
    throw new Error(label+" database connection is not a Neon compute endpoint.");
  }
  if(!labels[0].endsWith("-pooler"))labels[0]+="-pooler";
  parsed.hostname=labels.join(".");
  return parsed.toString();
}
