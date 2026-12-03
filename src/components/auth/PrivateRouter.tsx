import { Navigate, Outlet } from "react-router-dom";
import { getRole, isAuthenticated} from "../auth/Auth";

interface PrivateRouteProps {
  allowedRoles?: string[];
}

function PrivateRoute({ allowedRoles }: PrivateRouteProps) {
  if (!isAuthenticated()) {
    return <Navigate to="/" replace />;
  }

  const role = getRole();
  if (allowedRoles && (!role || !allowedRoles.includes(role))) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

export default PrivateRoute;