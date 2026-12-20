import React, { useMemo } from 'react';
import NavCollapse from './nav-collapse';
import SimpleBar from 'simplebar-react';
import FullLogo from '../../shared/logo/FullLogo';

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
} from 'src/components/ui/sidebar';
import { NavSecondary } from './NavSecondary';
import { Badge } from 'src/components/ui/badge';
import { useAccessControl, useAuth, useMedicalRecords, usePatient } from 'src/context/pakhealth/hooks';
import { alertHiddenFromDoctor } from 'src/utils/pakhealth/privacy';
import { buildPakHealthNav } from './pakhealth-nav';
import { isBackendMode } from 'src/config/env';

const SidebarLayout = ({ ...props }: React.ComponentProps<typeof Sidebar>) => {
  const { session } = useAuth();
  const { patients } = usePatient();
  const { access } = useAccessControl();
  const { drafts, records, alerts } = useMedicalRecords();
  const patientId = session?.role === 'patient' ? session.patientId : undefined;
  const pending = drafts.filter((item) => item.status === 'extracted' && (!patientId || item.patientId === patientId)).length
    + records.filter((item) => {
      if (item.verificationStatus !== 'pending') return false;
      if (patientId && item.patientId !== patientId) return false;
      if (session?.role === 'doctor' && access[item.patientId] === false && item.layer === 'specific') return false;
      return true;
    }).length;
  const openAlerts = alerts.filter((item) => {
    if (item.status !== 'open') return false;
    if (patientId && item.patientId !== patientId) return false;
    if (session?.role !== 'doctor') return true;
    const patient = patients.find((person) => person.id === item.patientId);
    if (!patient) return true;
    return !alertHiddenFromDoctor(patient, item, access[patient.id] !== false);
  }).length;
  const menu = useMemo(
    () => buildPakHealthNav(session?.role ?? 'patient', { pending, alerts: openAlerts }),
    [session?.role, pending, openAlerts],
  );

  return (
     <Sidebar
            variant="inset"
            collapsible="icon"
            {...props}
            className="sidebar-box **:data-[slot=sidebar-inner]:bg-background **:data-[slot=sidebar-inner]:border **:data-[slot=sidebar-inner]:border-border group-data-[state=collapsed]:hover:shadow-xl"
            side="left"
        >
            <SidebarHeader className="p-3 group-data-[state=collapsed]:px-2.5 flex flex-row items-center justify-between border-b border-border">
                <FullLogo />
                <Badge className="group-data-[state=collapsed]:hidden" variant={"secondary"}>{isBackendMode() ? 'Live' : 'Demo'}</Badge>
            </SidebarHeader>

            <SidebarContent>
                <SimpleBar style={{ height: "100%" }} >
                    <SidebarGroup className="flex items-center justify-center group-data-[state=collapsed]:px-2 px-3 py-4">
                        <div className="px-0 group-data-[state=collapsed]:px-0 w-full flex flex-col gap-4">
                            <NavCollapse menu={menu} className="text-sm" />
                        </div>
                    </SidebarGroup>
                </SimpleBar>
            </SidebarContent>

            <SidebarFooter className="p-4">
                <div className="hide-menu flex flex-col gap-2">
                    <NavSecondary />
                </div>
            </SidebarFooter>

        </Sidebar >

  );
};

export default SidebarLayout;
