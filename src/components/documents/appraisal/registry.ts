import type { ComponentType } from 'react';
import type { FormProps } from './InputGroup';
import { BM06 } from './BM06';
import { BM07 } from './BM07';
import { BM08 } from './BM08';
import { BM09 } from './BM09';

import { BM11 } from './BM11';
import { BM22 } from './BM22';
import { BM23 } from './BM23';

export const appraisalForms: Record<string, ComponentType<FormProps>> = {
  BM06, BM07, BM08, BM09, BM11, BM22, BM23,
};
