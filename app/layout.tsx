import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"Fishwhere — Small tasks. A way out.",description:"Create your account, add your tasks and choose a world. Every completed task brings your fish closer to freedom.",icons:{icon:"/assets/logo.svg"},
verification: { google: ["rvmNVyflBe9k7AGn7o8Meqf6XZ8u4WcWPXscmkiF8tU", "1XskjO3mrlMqCalZSuNFRIvcQAiFRdVCgLxdtN3vztA"] }};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
