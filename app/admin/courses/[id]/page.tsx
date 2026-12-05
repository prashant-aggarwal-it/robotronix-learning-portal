"use client";
import {useParams} from "next/navigation";
import {CourseDetails} from "@/features/academy/courses/CourseDetails";
export default function Page(){const {id}=useParams<{id:string}>();return <CourseDetails key={id} id={id}/>;}
