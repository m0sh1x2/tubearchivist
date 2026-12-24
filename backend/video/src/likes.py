"""
Functionality:
- store per-user likes in Elasticsearch
- likes are durable and independent from ta_video documents
"""

from datetime import datetime

from common.src.es_connect import ElasticWrap

LIKE_INDEX = "ta_like"
MAX_LIKES = 10000


def _doc_id(user_id: int, youtube_id: str) -> str:
    """build like document id"""
    return f"{user_id}:{youtube_id}"


def _user_id_term(user_id: int) -> dict:
    """keyword term for user_id"""
    return {"term": {"user_id": {"value": str(user_id)}}}


def like(user_id: int, youtube_id: str) -> bool:
    """create or refresh a like for this user and video"""
    response, status_code = ElasticWrap(f"ta_video/_doc/{youtube_id}").get(
        print_error=False
    )
    if status_code == 404 or not response.get("_source"):
        return False

    channel_id = response["_source"]["channel"]["channel_id"]
    document = {
        "user_id": user_id,
        "youtube_id": youtube_id,
        "channel_id": channel_id,
        "liked_date": int(datetime.now().timestamp()),
    }
    ElasticWrap(f"{LIKE_INDEX}/_doc/{_doc_id(user_id, youtube_id)}").put(
        document, refresh=True
    )

    return True


def unlike(user_id: int, youtube_id: str) -> None:
    """remove a like for this user and video"""
    ElasticWrap(f"{LIKE_INDEX}/_doc/{_doc_id(user_id, youtube_id)}").delete(
        refresh=True, print_error=False
    )


def liked_ids(user_id: int) -> list[str]:
    """return youtube ids liked by this user, newest first"""
    data = {
        "size": MAX_LIKES,
        "query": _user_id_term(user_id),
        "sort": [{"liked_date": {"order": "desc"}}],
        "_source": ["youtube_id"],
    }
    response, status_code = ElasticWrap(f"{LIKE_INDEX}/_search").get(
        data=data, print_error=False
    )
    if status_code != 200:
        return []

    hits = response.get("hits", {}).get("hits", [])
    return [hit["_source"]["youtube_id"] for hit in hits]


def delete_for_video(youtube_id: str) -> None:
    """delete likes for a video"""
    data = {"query": {"term": {"youtube_id": {"value": youtube_id}}}}
    ElasticWrap(f"{LIKE_INDEX}/_delete_by_query?refresh=true").post(data)


def delete_for_channel(channel_id: str) -> None:
    """delete likes for a channel"""
    data = {"query": {"term": {"channel_id": {"value": channel_id}}}}
    ElasticWrap(f"{LIKE_INDEX}/_delete_by_query?refresh=true").post(data)


def delete_for_user(user_id: int) -> None:
    """delete likes for a user"""
    data = {"query": _user_id_term(user_id)}
    ElasticWrap(f"{LIKE_INDEX}/_delete_by_query?refresh=true").post(data)
