// @vitest-environment jsdom
import { useState, type ComponentProps } from 'react';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CustomerDrawerForm } from '../customer/CustomerDrawerForm';
import { identityDraft } from '../../lib/customerIdentity';

afterEach(cleanup);

function Form() {
  const [identity, setIdentity] = useState(() => identityDraft());
  const [tab, setTab] = useState<'basic' | 'khlq'>('basic');
  const state = {
    identity, setIdentity, inputAddress: 'Huế', inputKhlqAddress: 'Hà Nội',
    inputNationalId: '', inputSpouseNationalId: '', inputMaritalStatus: 'Đã kết hôn',
  } as ComponentProps<typeof CustomerDrawerForm>['formState'];
  return <CustomerDrawerForm isOpen selectedCustomer={null} formState={state}
    drawerTab={tab} setDrawerTab={setTab} onClose={vi.fn()} onSave={vi.fn()} onDelete={vi.fn()} />;
}

it('chuyển tab giữ bản nháp và ô chọn tạm trú độc lập', () => {
  render(<Form />);
  const same = () => screen.getByLabelText('Tạm trú giống thường trú') as HTMLInputElement;
  const temporary = () => screen.getByLabelText('Địa chỉ tạm trú') as HTMLInputElement;
  fireEvent.click(same());
  expect(temporary().value).toBe('Huế');
  expect(temporary().disabled).toBe(true);
  fireEvent.click(screen.getByText('KH hôn phối'));
  expect(same().checked).toBe(false);
  fireEvent.change(temporary(), { target: { value: 'Đà Nẵng' } });
  fireEvent.click(same());
  expect(temporary().value).toBe('Hà Nội');
  fireEvent.click(same());
  fireEvent.click(screen.getByText('KH vay'));
  expect(same().checked).toBe(true);
  fireEvent.click(screen.getByText('KH hôn phối'));
  expect(temporary().value).toBe('Đà Nẵng');
});
