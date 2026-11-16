import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"Fishwhere — Small tasks. A way out.",description:"Create your account, add your tasks and choose a world. Every completed task brings your fish closer to freedom.",icons:{icon:"/assets/logo.svg"}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
