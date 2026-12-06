import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SideBar from './SideBar';

function renderSidebar(permissions) {
  const onModuleChange = vi.fn();
  render(
    <SideBar
      onModuleChange={onModuleChange}
      activeModule="home"
      isExpanded
      toggleSidebar={vi.fn()}
      sidebarRef={{ current: null }}
      userName="Cliente"
      userRole="CLIENTE"
      permissions={permissions}
    />
  );
  return onModuleChange;
}

describe('SideBar Ecommerce permissions', () => {
  it('does not show Ecommerce without its read permission', () => {
    renderSidebar([]);

    expect(screen.queryByRole('button', { name: 'Ecommerce' })).not.toBeInTheDocument();
  });

  it('shows Ecommerce and opens it when the role has its read permission', () => {
    const onModuleChange = renderSidebar(['ecommerce.read']);

    fireEvent.click(screen.getByRole('button', { name: 'Ecommerce' }));

    expect(onModuleChange).toHaveBeenCalledWith('ecommerce');
  });
});
