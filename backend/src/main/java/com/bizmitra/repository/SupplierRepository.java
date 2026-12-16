package com.bizmitra.repository;

import com.bizmitra.entity.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface SupplierRepository extends JpaRepository<Supplier, UUID> {

    @Query(value = """
            select s.* from suppliers s
            where (:material = '' or exists (
                    select 1 from unnest(s.materials) m
                    where lower(m) like '%' || lower(:material) || '%'))
              and (:location = '' or lower(coalesce(s.location, '')) like '%' || lower(:location) || '%')
              and (:q = '' or lower(s.name) like '%' || lower(:q) || '%')
            order by s.name
            """, nativeQuery = true)
    List<Supplier> search(@Param("material") String material,
                          @Param("location") String location,
                          @Param("q") String q);
}
