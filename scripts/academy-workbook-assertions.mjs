// Test-only reader for the existing uncompressed OOXML writer; no runtime dependency.
import {readFile} from "node:fs/promises";
function readStoredWorkbook(bytes){
 const sheets=new Map();
 let offset=0;
 while(offset+30<=bytes.length&&bytes.readUInt32LE(offset)===0x04034b50){
  const flags=bytes.readUInt16LE(offset+6),method=bytes.readUInt16LE(offset+8),size=bytes.readUInt32LE(offset+18);
  if(method!==0||(flags&8)!==0)throw Error("Unexpected workbook ZIP format");
  const nameLength=bytes.readUInt16LE(offset+26),extraLength=bytes.readUInt16LE(offset+28);
  const start=offset+30+nameLength+extraLength,end=start+size;
  if(end>bytes.length)throw Error("Truncated workbook");
  const name=bytes.subarray(offset+30,offset+30+nameLength).toString("utf8");
  if(sheets.has(name))throw Error("Duplicate workbook entry");
  sheets.set(name,bytes.subarray(start,end).toString("utf8"));
  offset=end;
 }
 if(!sheets.has("xl/workbook.xml")||offset+4>bytes.length||bytes.readUInt32LE(offset)!==0x02014b50)throw Error("Invalid workbook archive");
 return sheets;
}
function worksheetRows(xml){
 const decode=s=>s.replace(/&(amp|lt|gt|quot|apos);/g,(_,name)=>({amp:"&",lt:"<",gt:">",quot:'"',apos:"'"}[name]));
 return [...xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map(row=>Object.fromEntries([...row[1].matchAll(/<c\b[^>]*\br="([A-Z]+)\d+"[^>]*>([\s\S]*?)<\/c>/g)].map(cell=>[cell[1],decode(cell[2].match(/<t\b[^>]*>([\s\S]*?)<\/t>/)?.[1]??cell[2].match(/<v>([\s\S]*?)<\/v>/)?.[1]??"")])));
}
function workbookTable(archive,index){
 const xml=archive.get("xl/worksheets/sheet"+index+".xml");
 if(!xml||/<f(?:\s|>)/.test(xml))throw Error("Missing or formula-bearing worksheet");
 const [header,...rows]=worksheetRows(xml);
 if(!header)throw Error("Missing workbook headers");
 return rows.map(row=>Object.fromEntries(Object.entries(header).map(([column,label])=>[label,row[column]??""])));
}
export async function readAcademyWorkbook(download){
 const path=await download.path();
 if(!path||!download.suggestedFilename().endsWith(".xlsx"))throw Error("Expected actual XLSX download");
 const archive=readStoredWorkbook(await readFile(path));
 const manifest=archive.get("xl/workbook.xml");
 for(const name of ["Students","Enrollment History","Weekly Schedules"])if(!manifest.includes('name="'+name+'"'))throw Error("Missing worksheet "+name);
 return {students:workbookTable(archive,1),enrollments:workbookTable(archive,2),schedules:workbookTable(archive,3),xml:[...archive.values()].join("\n")};
}
