import ReactEChartsCore from "echarts-for-react/lib/core";
import * as echarts from "echarts/core";
import { BarChart } from "echarts/charts";
import {
  TooltipComponent,
  GridComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { WalletAllocation } from "../../types";
import { formatUSD } from "../../utils/format";

echarts.use([BarChart, TooltipComponent, GridComponent, CanvasRenderer]);

interface Props {
  data: WalletAllocation[];
}

export default function WalletBarChart({ data }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-charcoal-400 text-sm">
        No holdings data available
      </div>
    );
  }

  const option = {
    tooltip: {
      trigger: "axis" as const,
      backgroundColor: "#1A1D1E",
      borderColor: "transparent",
      textStyle: { color: "#F5F1EA", fontFamily: "Outfit", fontSize: 12 },
      formatter: (params: Array<{ name: string; value: number }>) => {
        const p = params[0];
        return `<b>${p.name}</b><br/>${formatUSD(p.value)}`;
      },
    },
    grid: {
      left: 10,
      right: 24,
      top: 16,
      bottom: 0,
      containLabel: true,
    },
    xAxis: {
      type: "category" as const,
      data: data.map((d) => d.wallet_label || "Unlabeled"),
      axisLine: { lineStyle: { color: "#E5E0D8" } },
      axisTick: { show: false },
      axisLabel: {
        color: "#5C6366",
        fontFamily: "Outfit",
        fontSize: 11,
        rotate: data.length > 4 ? 30 : 0,
      },
    },
    yAxis: {
      type: "value" as const,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: "#F0EDE6" } },
      axisLabel: {
        color: "#9CA3A6",
        fontFamily: "Outfit",
        fontSize: 11,
        formatter: (v: number) => formatUSD(v),
      },
    },
    series: [
      {
        type: "bar",
        data: data.map((d) => d.value),
        barWidth: "50%",
        barMaxWidth: 48,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: "#E07A5F" },
            { offset: 1, color: "#F09B75" },
          ]),
          borderRadius: [6, 6, 0, 0],
        },
        emphasis: {
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: "#D4603E" },
              { offset: 1, color: "#E07A5F" },
            ]),
          },
        },
      },
    ],
  };

  return (
    <ReactEChartsCore
      echarts={echarts}
      option={option}
      style={{ height: 280 }}
      notMerge
    />
  );
}
