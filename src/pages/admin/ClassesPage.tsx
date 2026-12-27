import React from 'react';
import { ClassesManager } from '../../shared/classes';

interface ClassesPageProps {
  onNavigateRoute?: (route: '/admin/timetable-classes' | '/admin/attendance') => void;
}

export const ClassesPage: React.FC<ClassesPageProps> = ({ onNavigateRoute }) => {
  return <ClassesManager onNavigateRoute={onNavigateRoute} />;
};
