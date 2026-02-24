import { Tabs } from 'expo-router';
import { Home, MessageSquare, Calendar, Folder, User, Settings } from 'lucide-react-native';
import { Colors } from '../../lib/theme';

export default function TabLayout() {
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: Colors.primary,
                tabBarInactiveTintColor: Colors.tabInactive,
                tabBarStyle: {
                    borderTopWidth: 1,
                    borderTopColor: Colors.border,
                    backgroundColor: Colors.tabBg,
                    height: 60,
                    paddingBottom: 8,
                },
                tabBarLabelStyle: {
                    fontSize: 10.5,
                    fontFamily: 'DMSans_500Medium',
                },
            }}>
            <Tabs.Screen
                name="index"
                options={{
                    title: 'Home',
                    tabBarIcon: ({ color, size }) => <Home color={color} size={size - 2} />,
                }}
            />
            <Tabs.Screen
                name="chat"
                options={{
                    title: 'Consult AI',
                    tabBarIcon: ({ color, size }) => <MessageSquare color={color} size={size - 2} />,
                }}
            />
            <Tabs.Screen
                name="schedule"
                options={{
                    title: 'Schedule',
                    tabBarIcon: ({ color, size }) => <Calendar color={color} size={size - 2} />,
                }}
            />
            <Tabs.Screen
                name="records"
                options={{
                    title: 'Records',
                    tabBarIcon: ({ color, size }) => <Folder color={color} size={size - 2} />,
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Profile',
                    tabBarIcon: ({ color, size }) => <User color={color} size={size - 2} />,
                }}
            />
            <Tabs.Screen
                name="settings"
                options={{
                    title: 'Settings',
                    tabBarIcon: ({ color, size }) => <Settings color={color} size={size - 2} />,
                }}
            />
        </Tabs>
    );
}
