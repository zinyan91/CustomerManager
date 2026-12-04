import React, { useState, useCallback } from 'react';
import {
  Calculator, CalendarCheck, Layers, TrendingUp, TrendingDown, ShieldCheck, Award, RefreshCw, BarChart2, AlertTriangle, FileText, PiggyBank, Percent, ArrowLeftRight,
} from 'lucide-react';

export type ToolId =
  | 'loan'
  | 'stk_single'
  | 'stk_multi'
  | 'rate_reduction'
  | 'credit_capacity'
  | 'prepayment_analysis'
  | 'settlement_estimate'
  | 'repayment_compare'
  | 'rate_conversion'
  | 'overdue_penalty'
  | 'deposit_interest'
  | 'deposit_compare'
  | 'currency_conversion';

export type CategoryId = 'credit' | 'stk' | 'rate' | 'savings' | 'currency';

export interface ToolCategory {
  id: CategoryId;
  label: string;
  icon: React.ElementType;
  tools: { id: ToolId; label: string; icon: React.ElementType }[];
}

export const CALCULATOR_CATEGORIES: ToolCategory[] = [
  {
    id: 'credit',
    label: '1. Khoản Vay & Thu Nợ',
    icon: FileText,
    tools: [
      { id: 'loan', label: '1. Tính Lịch Thu Nợ Khoản Vay', icon: Calculator },
      { id: 'credit_capacity', label: '2. Thẩm Định Hạn Mức (DTI/LTV)', icon: ShieldCheck },
      { id: 'prepayment_analysis', label: '3. Phân Tích Trả Nợ Trước Hạn', icon: Award },
      { id: 'settlement_estimate', label: '4. Ước Tính Tất Toán Nhiều Khoản', icon: CalendarCheck },
      { id: 'repayment_compare', label: '5. So Sánh Gốc Đều vs Niên Kim', icon: BarChart2 },
    ],
  },
  {
    id: 'stk',
    label: '2. Cho Vay Cầm Cố STK',
    icon: PiggyBank,
    tools: [
      { id: 'stk_single', label: '1. Tính Cầm Cố STK Đơn', icon: Layers },
      { id: 'stk_multi', label: '2. Tính Cầm Cố STK Tái Tục', icon: TrendingUp },
    ],
  },
  {
    id: 'rate',
    label: '3. Lãi Suất & Phạt Quá Hạn',
    icon: Percent,
    tools: [
      { id: 'rate_reduction', label: '1. Tính Giảm Lãi Suất Vay', icon: TrendingDown },
      { id: 'rate_conversion', label: '2. Quy Đổi Lãi Phẳng & EAR', icon: RefreshCw },
      { id: 'overdue_penalty', label: '3. Tính Phạt Chậm Trả Quá Hạn', icon: AlertTriangle },
    ],
  },
  {
    id: 'savings',
    label: '4. Gửi tiết kiệm',
    icon: PiggyBank,
    tools: [
      { id: 'deposit_interest', label: '1. Tính lãi tiết kiệm', icon: Calculator },
      { id: 'deposit_compare', label: '2. So sánh hai ngân hàng', icon: BarChart2 },
    ],
  },
  {
    id: 'currency',
    label: '5. Ngoại tệ',
    icon: ArrowLeftRight,
    tools: [{ id: 'currency_conversion', label: '1. Quy đổi ngoại tệ', icon: Calculator }],
  },
];

export function useCalculatorController() {
  const [activeCategory, setActiveCategory] = useState<CategoryId>('credit');
  const [activeTool, setActiveTool] = useState<ToolId>('loan');

  const currentCategory = CALCULATOR_CATEGORIES.find(c => c.id === activeCategory) || CALCULATOR_CATEGORIES[0];

  const handleSelectCategory = useCallback((catId: CategoryId) => {
    setActiveCategory(catId);
    const cat = CALCULATOR_CATEGORIES.find(c => c.id === catId);
    if (cat && cat.tools.length > 0) {
      setActiveTool(cat.tools[0].id);
    }
  }, []);

  return {
    activeCategory,
    activeTool,
    setActiveTool,
    currentCategory,
    handleSelectCategory,
    categories: CALCULATOR_CATEGORIES,
  };
}
