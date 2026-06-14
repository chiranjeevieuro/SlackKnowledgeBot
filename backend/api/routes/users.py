"""
User management routes.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from db.database import fetch_all, fetch_one, execute as db_execute

router = APIRouter(prefix="/api/users", tags=["users"])


class UpdateUserRequest(BaseModel):
    name: str | None = None
    location: str | None = None
    department: str | None = None
    team: str | None = None


@router.get("")
async def list_users():
    return await fetch_all("SELECT * FROM users ORDER BY name")


@router.get("/{user_id}")
async def get_user(user_id: str):
    user = await fetch_one("SELECT * FROM users WHERE id=?", (user_id,))
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.patch("/{user_id}")
async def update_user(user_id: str, req: UpdateUserRequest):
    user = await fetch_one("SELECT * FROM users WHERE id=?", (user_id,))
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if req.name:
        await db_execute("UPDATE users SET name=? WHERE id=?", (req.name, user_id))
    if req.location:
        await db_execute("UPDATE users SET location=? WHERE id=?", (req.location, user_id))
    if req.department:
        await db_execute("UPDATE users SET department=? WHERE id=?", (req.department, user_id))
    if req.team:
        await db_execute("UPDATE users SET team=? WHERE id=?", (req.team, user_id))

    return await fetch_one("SELECT * FROM users WHERE id=?", (user_id,))
