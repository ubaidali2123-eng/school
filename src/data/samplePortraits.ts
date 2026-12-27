export interface SamplePortraitOption {
  id: string;
  label: string;
  category: 'teacher' | 'student';
  gender: 'male' | 'female';
  url: string;
}

export const TEACHER_SAMPLE_PORTRAITS: SamplePortraitOption[] = [
  {
    id: 'teacher-male-1',
    label: 'Male Teacher 1',
    category: 'teacher',
    gender: 'male',
    url: '/assets/people/samples/teacher-male-1.jpg',
  },
  {
    id: 'teacher-male-2',
    label: 'Male Teacher 2',
    category: 'teacher',
    gender: 'male',
    url: '/assets/people/samples/teacher-male-2.jpg',
  },
  {
    id: 'teacher-female-1',
    label: 'Female Teacher 1',
    category: 'teacher',
    gender: 'female',
    url: '/assets/people/samples/teacher-female-1.jpg',
  },
  {
    id: 'teacher-female-2',
    label: 'Female Teacher 2',
    category: 'teacher',
    gender: 'female',
    url: '/assets/people/samples/teacher-female-2.jpg',
  },
];

export const STUDENT_SAMPLE_PORTRAITS: SamplePortraitOption[] = [
  {
    id: 'student-boy-1',
    label: 'Boy Student 1',
    category: 'student',
    gender: 'male',
    url: '/assets/people/samples/student-boy-1.jpg',
  },
  {
    id: 'student-boy-2',
    label: 'Boy Student 2',
    category: 'student',
    gender: 'male',
    url: '/assets/people/samples/student-boy-2.jpg',
  },
  {
    id: 'student-girl-1',
    label: 'Girl Student 1',
    category: 'student',
    gender: 'female',
    url: '/assets/people/samples/student-girl-1.jpg',
  },
];
