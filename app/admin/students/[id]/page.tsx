"use client";
import {useParams} from "next/navigation";
import {StudentProfile} from "@/features/academy/students/StudentProfile";
/** Legacy route adapter for original student profile; role guard is shared. */
export default function EditStudent(){
 const {id}=useParams<{id:string}>();
 return <StudentProfile id={id}/>;
}
