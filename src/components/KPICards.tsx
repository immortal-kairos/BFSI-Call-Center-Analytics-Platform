"use client";

interface KPICardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    icon: React.ReactNode;
    color: "blue" | "green" | "amber" | "red" | "purple";
}

const colorMap = {
    blue: {
        bg: "bg-blue-50",
        text: "text-blue-600",
        iconBg: "bg-blue-100",
    },
    green: {
        bg: "bg-emerald-50",
        text: "text-emerald-600",
        iconBg: "bg-emerald-100",
    },
    amber: {
        bg: "bg-amber-50",
        text: "text-amber-600",
        iconBg: "bg-amber-100",
    },
    red: {
        bg: "bg-red-50",
        text: "text-red-600",
        iconBg: "bg-red-100",
    },
    purple: {
        bg: "bg-purple-50",
        text: "text-purple-600",
        iconBg: "bg-purple-100",
    },
};

export default function KPICards({
    cards,
}: {
    cards: KPICardProps[];
}) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((card, i) => {
                const colors = colorMap[card.color];
                return (
                    <div
                        key={i}
                        className={`${colors.bg} rounded-xl p-5 border border-white shadow-sm`}
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-500">
                                    {card.title}
                                </p>
                                <p
                                    className={`text-2xl font-bold mt-1 ${colors.text}`}
                                >
                                    {card.value}
                                </p>
                                {card.subtitle && (
                                    <p className="text-xs text-slate-400 mt-1">
                                        {card.subtitle}
                                    </p>
                                )}
                            </div>
                            <div
                                className={`${colors.iconBg} p-2.5 rounded-lg ${colors.text}`}
                            >
                                {card.icon}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}