"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { User } from "@supabase/supabase-js";

type PayType = "alipay" | "wxpay";

const PAY_OPTIONS: { value: PayType; label: string; icon: string }[] = [
  { value: "alipay", label: "支付宝", icon: "💳" },
  { value: "wxpay", label: "微信支付", icon: "💚" },
];

const FEATURES = [
  "AI 五官精细分析（脸型/眼/鼻/口/肤质）",
  "颜值综合评分（0–100分）",
  "历史名人气质匹配",
  "专属颜值风格档案",
  "即时出结果，无需等待",
];

export default function Pricing() {
  const [payType, setPayType] = useState<PayType>("alipay");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [checkingUser, setCheckingUser] = useState(true);
  const router = useRouter();
  const supabase = createClient();

  // 检查登录状态
  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user || null);
      setCheckingUser(false);
    };
    checkUser();
  }, [supabase]);

  // 处理支付
  const handlePayment = async () => {
    setError(null);

    // 未登录 → 跳转登录页
    if (!user) {
      router.push("/signin");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/checkout/providers/zpay/url", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: payType }),
      });
      const json = await res.json();

      if (!res.ok || json?.error) {
        const msg =
          json?.error === "UNAUTHORIZED"
            ? "请先登录后再支付"
            : json?.error === "ZPAY_NOT_CONFIGURED"
            ? "支付服务暂未配置，请联系管理员"
            : json?.error || "获取支付链接失败";
        throw new Error(msg);
      }

      if (!json?.url) throw new Error("服务器未返回支付链接");

      // 跳转 zpay 收银台
      window.location.href = json.url;
    } catch (e: any) {
      setError(e?.message || "支付请求失败，请稍后重试");
      setLoading(false);
    }
  };

  return (
    <section className="relative border-t border-gray-100">
      <div
        className="absolute top-0 left-0 right-0 bg-gradient-to-b from-gray-50 to-white h-1/2 pointer-events-none -z-10"
        aria-hidden="true"
      />
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="py-12 md:py-20">
          {/* 标题 */}
          <div className="max-w-3xl mx-auto text-center pb-12 md:pb-16">
            <h2 className="h2 font-cabinet-grotesk">
              一次支付，立享 AI 颜值鉴定
            </h2>
            <p className="text-gray-500 mt-3 text-base">
              上传照片 → 支付{" "}
              <span className="font-semibold text-gray-700">¥0.50</span> →
              获得专属颜值报告
            </p>
          </div>

          {/* 定价卡片 */}
          <div className="max-w-sm mx-auto">
            <div
              className="relative flex flex-col h-full p-8 bg-white border border-gray-200 rounded-2xl shadow-sm"
              data-aos="fade-up"
            >
              {/* 角标 */}
              <div className="absolute top-0 right-0 mr-6 -mt-4">
                <span className="inline-flex items-center text-sm font-semibold py-1 px-4 text-emerald-600 bg-emerald-100 rounded-full">
                  一次性付费
                </span>
              </div>

              {/* 价格 */}
              <div className="mb-6">
                <div className="font-cabinet-grotesk text-xl font-semibold mb-1 text-gray-800">
                  颜究院 · AI 颜值鉴定
                </div>
                <div className="font-cabinet-grotesk inline-flex items-baseline mb-2">
                  <span className="text-3xl font-medium text-gray-400">¥</span>
                  <span className="text-6xl font-bold text-gray-900">0.50</span>
                  <span className="ml-1 font-medium text-gray-400">/ 次</span>
                </div>
                <p className="text-gray-500 text-sm">
                  支付后即解锁一次 AI 颜值分析，结果即时返回
                </p>
              </div>

              {/* 错误提示 */}
              {error && (
                <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg flex items-start gap-2">
                  <span className="shrink-0 mt-0.5">⚠️</span>
                  <span>{error}</span>
                </div>
              )}

              {/* 支付方式 */}
              <div className="mb-5">
                <p className="text-sm font-medium text-gray-600 mb-2">
                  选择支付方式
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {PAY_OPTIONS.map(({ value, label, icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPayType(value)}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                        payType === value
                          ? "border-blue-500 bg-blue-50 text-blue-700"
                          : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                      }`}
                    >
                      <span>{icon}</span>
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 支付按钮 */}
              <button
                className="btn w-full py-3 text-base font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                onClick={handlePayment}
                disabled={loading || checkingUser}
              >
                {checkingUser ? (
                  "检查登录状态..."
                ) : loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg
                      className="animate-spin h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    跳转支付中...
                  </span>
                ) : !user ? (
                  "登录后支付 ¥0.50"
                ) : (
                  `立即支付 ¥0.50（${
                    PAY_OPTIONS.find((p) => p.value === payType)?.label
                  }）`
                )}
              </button>

              {!user && !checkingUser && (
                <p className="text-center text-xs text-gray-400 mt-2">
                  点击后将跳转登录页面
                </p>
              )}

              <p className="text-center text-xs text-gray-400 mt-3">
                安全支付 · 即时解锁 · 仅供娱乐
              </p>

              {/* 功能列表 */}
              <div className="mt-6 pt-6 border-t border-gray-100">
                <p className="font-medium text-gray-700 mb-4 text-sm">
                  支付后包含以下内容：
                </p>
                <ul className="space-y-3">
                  {FEATURES.map((text, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 text-sm text-gray-500"
                    >
                      <svg
                        className="w-3 h-3 fill-current text-emerald-500 shrink-0 mt-1"
                        viewBox="0 0 12 12"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path d="M10.28 2.28L3.989 8.575 1.695 6.28A1 1 0 00.28 7.695l3 3a1 1 0 001.414 0l7-7A1 1 0 0010.28 2.28z" />
                      </svg>
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
