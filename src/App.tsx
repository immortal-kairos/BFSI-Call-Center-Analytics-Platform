import { RouterProvider, usePathname } from "@/lib/router";
import Sidebar from "@/components/Sidebar";
import DashboardPage from "@/pages/DashboardPage";
import CallsPage from "@/pages/CallsPage";
import UploadPage from "@/pages/UploadPage";
import AgentsPage from "@/pages/AgentsPage";
import CompliancePage from "@/pages/CompliancePage";
import IntentsPage from "@/pages/IntentsPage";
import LogsPage from "@/pages/LogsPage";

function MainContent() {
    const pathname = usePathname();

    const renderPage = () => {
        if (pathname === "/upload" || pathname.startsWith("/upload")) {
            return <UploadPage />;
        }
        if (pathname === "/calls" || pathname.startsWith("/calls")) {
            return <CallsPage />;
        }
        if (pathname === "/agents" || pathname.startsWith("/agents")) {
            return <AgentsPage />;
        }
        if (pathname === "/compliance" || pathname.startsWith("/compliance")) {
            return <CompliancePage />;
        }
        if (pathname === "/intents" || pathname.startsWith("/intents")) {
            return <IntentsPage />;
        }
        if (pathname === "/logs" || pathname.startsWith("/logs")) {
            return <LogsPage />;
        }
        return <DashboardPage />;
    };

    return (
        <div className="flex min-h-screen bg-slate-100">
            <Sidebar />
            <main className="flex-1 ml-[260px] p-6 lg:p-8 max-w-7xl">
                {renderPage()}
            </main>
        </div>
    );
}

export default function App() {
    return (
        <RouterProvider>
            <MainContent />
        </RouterProvider>
    );
}
